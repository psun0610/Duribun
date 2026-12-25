'use server'

import { getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { failure, gateway, isId } from './gateway'
import { isVerified, kakaoHit } from './kakao'
import { lookupLocation } from './catalog'
import { savePart } from './photos'
import { actions, type Action, type Hit, type Input, type Pin, type Result } from './types'

type Session = NonNullable<Awaited<ReturnType<typeof gateway>>>

// Use exactly the same lookup for the preview and the final write. Never trust
// the client to provide the catalog's answer, even with a signed search hit.
async function locate(db: Session, input: Input): Promise<Result> {
    const state = await db.call('state')
    if (!state.ok) return state
    if (state.status !== 'active') return failure('locked')
    const { address } = input
    if (typeof address !== 'string' || !address.trim() || address.length > 150) return failure('invalid')
    if (input.providerId == null && !('token' in input)) {
        const name = input.name
        if (name !== undefined && (typeof name !== 'string' || name.length > 80)) return failure('invalid')
        return lookupLocation({ address: address.trim(), name: name?.trim() })
    }
    if (!isVerified(input)) return failure('invalid')
    const { providerId, providerUrl, name, category, categoryHint, roadAddress, token } = input
    return lookupLocation({ providerId, providerUrl, name, address, category, categoryHint, roadAddress, token })
}

export async function locateV2(input: Hit | { address: string; name?: string }): Promise<Result> {
    try {
        const db = await gateway()
        if (!db) return failure('unauthorized')
        if (!input || typeof input !== 'object' || Array.isArray(input)) return failure('invalid')
        return await locate(db, input)
    } catch {
        return failure()
    }
}

function sameText(left: string, right: string) {
    const normalize = (text: string) => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase()
    return normalize(left) === normalize(right)
}

function cleanPin(pin: unknown): Pin | null | undefined {
    if (pin == null) return pin
    if (typeof pin !== 'object' || !('latitude' in pin) || !('longitude' in pin) ||
        typeof pin.latitude !== 'number' || typeof pin.longitude !== 'number' ||
        !Number.isFinite(pin.latitude) || !Number.isFinite(pin.longitude)) return undefined
    return { latitude: pin.latitude, longitude: pin.longitude }
}

async function providerPhoto(db: Session) {
    const user = await getServerUser(db.client)
    if (!user || user.id !== db.uid) return
    const { avatarUrl } = getProfileInitialValues({
        profile: null, appMetadata: user.app_metadata,
        userMetadata: user.user_metadata, userEmail: user.email ?? null,
    })
    if (avatarUrl?.startsWith('https://')) return avatarUrl
}

export async function runV2(action: Action, input: Input = {}): Promise<Result> {
    try {
        if (!actions.includes(action) || !input || typeof input !== 'object' ||
            Array.isArray(input) || JSON.stringify(input).length > 16384) return failure('invalid')
        const read = ['state', 'list', 'detail', 'match'].includes(action)
        if (!read && !isId(input.requestId)) return failure('invalid')
        const db = await gateway()
        if (!db) return failure('unauthorized')
        if (action === 'state') {
            const result = await db.call(action)
            if (result.ok && result.status === 'active') {
                result.providerAvatar = await providerPhoto(db).catch(() => undefined)
            }
            return result
        }
        if (action === 'profile') {
            const { displayName, avatar, requestId } = input
            if (typeof displayName !== 'string' || !displayName.trim() ||
                Array.from(displayName.trim()).length > 20) return failure('invalid')
            const fields: Input = { displayName: displayName.trim(), requestId }
            if (avatar === 'default') fields.avatarUrl = null
            else if (avatar === 'provider') {
                fields.avatarUrl = await providerPhoto(db)
                if (!fields.avatarUrl) return failure()
            } else if (avatar !== 'keep') return failure('invalid')
            return db.call(action, fields)
        }
        if (action === 'receipt') input = { requestId: input.requestId }
        if (action === 'register') {
            const { requestId, kind, category, memo, pin, providerId, providerUrl,
                name, address, userName, userAddress, resolved } = input
            if ((providerId != null || 'token' in input) && !isVerified(input)) return failure('invalid')
            if (resolved !== undefined && resolved !== true) return failure('invalid')
            if (typeof name !== 'string' || typeof address !== 'string' ||
                (memo !== undefined && typeof memo !== 'string') ||
                (input.date != null && typeof input.date !== 'string') ||
                (kind !== 'visited' && kind !== 'candidate') ||
                (category !== 'cafe' && category !== 'restaurant' && category !== 'activity')) return failure('invalid')
            const fields = { requestId, kind, category, memo, ...('date' in input ? { date: input.date } : {}) }
            const point = cleanPin(pin)
            if (pin != null && !point) return failure('invalid')
            if (resolved) {
                const result = await locate(db, input)
                if (!result.ok) return result
                const location = result.location
                if (!location || !point ||
                    point.latitude !== location.latitude || point.longitude !== location.longitude) return failure('invalid')
                const verified = { ...fields, pin: { latitude: location.latitude, longitude: location.longitude } }
                if (providerId != null) {
                    if (location.source !== 'store' || !location.name ||
                        userName !== location.name || userAddress !== location.address) return failure('invalid')
                    input = { ...verified, providerId, providerUrl, userName: location.name, userAddress: location.address }
                } else {
                    if (location.source !== 'address' || address !== location.address) return failure('invalid')
                    input = { ...verified, name, address: location.address }
                }
            } else if (providerId != null) {
                // Legacy clients supplied their own nickname, area and manual pin.
                if (typeof userName !== 'string' || typeof userAddress !== 'string' ||
                    sameText(userName, name) || sameText(userAddress, address) ||
                    (typeof input.roadAddress === 'string' && sameText(userAddress, input.roadAddress))) {
                    return failure('invalid')
                }
                input = { ...fields, providerId, providerUrl, userName, userAddress, pin: point }
            } else {
                input = { ...fields, name, address, pin: point }
            }
        }
        const result = await db.call(action, input)
        if (!read && action !== 'receipt' && result.error === 'unavailable') {
            const receipt = await db.call('receipt', { requestId: input.requestId })
            return receipt.result ?? result
        }
        return result
    } catch {
        return failure()
    }
}

export async function searchV2(query: string): Promise<Result> {
    if (typeof query !== 'string' || !query.trim() || query.length > 200) return failure('invalid')
    try {
        const db = await gateway()
        if (!db) return failure('unauthorized')
        const state = await db.call('state')
        if (!state.ok) return state
        if (state.status !== 'active') return failure('locked')
        const key = process.env.KAKAO_REST_API_KEY
        if (!key) return failure()
        const url = new URL('/v2/local/search/keyword.json',
            process.env.KAKAO_LOCAL_API_BASE_URL || 'https://dapi.kakao.com')
        if (process.env.NODE_ENV === 'production' && url.origin !== 'https://dapi.kakao.com') {
            return failure()
        }
        url.searchParams.set('query', query.trim())
        url.searchParams.set('size', '15')
        const response = await fetch(url, {
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(8000),
            headers: { Authorization: 'KakaoAK ' + key },
        })
        if (!response.ok) return failure(response.status === 429 ? 'rate_limit' : 'unavailable')
        const { documents } = await response.json() as { documents: Record<string, string>[] }
        const hits = documents.map(doc => kakaoHit(doc, key)).filter((hit): hit is Hit => !!hit)
        if (!hits.length) return { ok: true, hits, matches: [] }
        const result = await db.call('match', { providerIds: hits.map(hit => hit.providerId) })
        return result.ok ? { ...result, hits } : result
    } catch {
        return failure()
    }
}

export async function uploadPart(data: FormData, part: number, parts: number): Promise<Result> {
    try {
        return await savePart(data, part, parts)
    } catch {
        return failure()
    }
}
