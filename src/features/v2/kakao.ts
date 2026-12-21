import { createHmac } from 'node:crypto'
import type { Category, Hit, Input } from './types'

function signature(hit: Input, key: string) {
    const { providerId, name, address, latitude, longitude, categoryHint, roadAddress, providerUrl } = hit
    return createHmac('sha256', key)
        .update(JSON.stringify([providerId, name, address, latitude, longitude, categoryHint, roadAddress, providerUrl]))
        .digest('hex')
}

export function isVerified(hit: Input) {
    const key = process.env.KAKAO_REST_API_KEY
    return !!key && hit.token === signature(hit, key)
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
        latitude: Number(doc.y),
        longitude: Number(doc.x),
        categoryHint: doc.category_name || '',
        roadAddress: doc.road_address_name || '',
        providerUrl: doc.place_url || '',
        category: category(doc.category_group_code),
    }
    if (!hit.name || !hit.address || !hit.providerId ||
        !Number.isFinite(hit.latitude) || !Number.isFinite(hit.longitude)) return null
    return { ...hit, token: signature(hit, key) }
}
