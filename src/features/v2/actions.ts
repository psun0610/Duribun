'use server'

import { getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { failure, gateway, isId } from './gateway'
import { isVerified, kakaoHit } from './kakao'
import { lookupLocation, searchCatalog } from './catalog'
import { addressKey, normalizeTitle } from './catalogAddress'
import { savePart } from './photos'
import { actions, type Action, type Hit, type Input, type LocationMatch, type Pin, type Result } from './types'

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

async function searchKakao(query: string): Promise<Result> {
    try {
        const key = process.env.KAKAO_REST_API_KEY
        if (!key) return failure()
        const url = new URL('/v2/local/search/keyword.json',
            process.env.KAKAO_LOCAL_API_BASE_URL || 'https://dapi.kakao.com')
        if (process.env.NODE_ENV === 'production' && url.origin !== 'https://dapi.kakao.com') {
            return failure()
        }
        url.searchParams.set('query', query)
        url.searchParams.set('size', '15')
        const response = await fetch(url, {
            cache: 'no-store',
            redirect: 'error',
            signal: AbortSignal.timeout(3500),
            headers: { Authorization: 'KakaoAK ' + key },
        })
        if (!response.ok) return failure(response.status === 429 ? 'rate_limit' : 'unavailable')
        const { documents } = await response.json() as { documents: Record<string, string>[] }
        const hits = documents.map(doc => kakaoHit(doc, key)).filter((hit): hit is Hit => !!hit)
        return { ok: true, hits }
    } catch {
        return failure()
    }
}

async function suggestionsFor(query: string): Promise<LocationMatch[]> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
        return await Promise.race([
            searchCatalog(query),
            new Promise<LocationMatch[]>(resolve => { timer = setTimeout(() => resolve([]), 2500) }),
        ])
    } catch {
        return []
    } finally {
        clearTimeout(timer)
    }
}

function branchKey(name: string, address: string) {
    return JSON.stringify([normalizeTitle(name), addressKey(address) || address.trim()])
}

export async function searchV2(query: string): Promise<Result> {
    if (typeof query !== 'string' || !query.trim() || query.length > 200) return failure('invalid')
    try {
        const db = await gateway()
        if (!db) return failure('unauthorized')
        const state = await db.call('state')
        if (!state.ok) return state
        if (state.status !== 'active') return failure('locked')
        const text = query.trim()
        const [provider, catalog] = await Promise.all([searchKakao(text), suggestionsFor(text)])
        if (!provider.ok && !catalog.length) return provider
        const hits = provider.hits ?? []
        const records = hits.length
            ? await db.call('match', { providerIds: hits.map(hit => hit.providerId) })
            : { ok: true, matches: [] }
        if (!records.ok) return records

        // Compare only complete branch identities. The provider ID takes priority
        // for saved entries, otherwise use the independently sourced store.
        const saved = new Set(records.matches?.map(match => match.providerId))
        const stores = new Map(catalog.map(row => [branchKey(row.name ?? '', row.address), row]))
        const existing = new Set<string>()
        const keep = hits.filter(hit => {
            const key = branchKey(hit.name, hit.roadAddress || hit.address)
            if (existing.has(key)) return false
            if (!stores.has(key)) return true
            if (!saved.has(hit.providerId)) return false
            stores.delete(key)
            existing.add(key)
            return true
        })
        return { ...records, hits: keep, suggestions: [...stores.values()] }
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
