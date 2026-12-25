import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Category, Hit, Input } from './types'

function signature(hit: Input, key: string) {
    const { providerId, name, address, categoryHint, roadAddress, providerUrl } = hit
    return createHmac('sha256', key)
        .update(JSON.stringify([providerId, name, address, categoryHint, roadAddress, providerUrl]))
        .digest('hex')
}

export function isVerified(hit: Input): hit is Hit {
    const key = process.env.KAKAO_REST_API_KEY
    if (!key || typeof hit.token !== 'string' || !/^[0-9a-f]{64}$/.test(hit.token)) return false
    if (![hit.providerId, hit.name, hit.address, hit.roadAddress, hit.categoryHint, hit.providerUrl]
        .every(field => typeof field === 'string')) return false
    if (hit.category !== null && hit.category !== 'cafe' &&
        hit.category !== 'restaurant' && hit.category !== 'activity') return false
    return timingSafeEqual(Buffer.from(hit.token), Buffer.from(signature(hit, key)))
}

function category(group: string): Category | null {
    if (group === 'CE7') return 'cafe'
    if (group === 'FD6') return 'restaurant'
    if (['AT4', 'CT1'].includes(group)) return 'activity'
    return null
}

export function kakaoHit(doc: Record<string, string>, key: string): Hit | null {
    const hit = {
        providerId: doc.id,
        name: doc.place_name,
        address: doc.address_name || doc.road_address_name,
        categoryHint: doc.category_name || '',
        roadAddress: doc.road_address_name || '',
        providerUrl: doc.place_url || '',
        category: category(doc.category_group_code),
    }
    if (!hit.name || !hit.address || !hit.providerId) return null
    return { ...hit, token: signature(hit, key) }
}
