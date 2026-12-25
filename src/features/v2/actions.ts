'use server'

import { getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { failure, gateway, isId } from './gateway'
import { isVerified, kakaoHit } from './kakao'
import { savePart } from './photos'
import { actions, type Action, type Hit, type Input, type Result } from './types'

async function providerPhoto(db: NonNullable<Awaited<ReturnType<typeof gateway>>>) {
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
        if (action === 'register') {
            if (input.providerId != null && !isVerified(input)) return failure('invalid')
            // Keep search results transient. Only the provider link and the couple's
            // own entry (including a separately placed pin) cross the RPC boundary.
            const { requestId, kind, category, memo, pin, providerId, providerUrl,
                name, address, userName, userAddress } = input
            input = {
                requestId, kind, category, memo, pin,
                ...('date' in input ? { date: input.date } : {}),
                ...(providerId == null ? { name, address } : {
                    providerId, providerUrl, userName, userAddress,
                }),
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
