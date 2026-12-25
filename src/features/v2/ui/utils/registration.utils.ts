import type { Hit } from '../../types'
import { DISTRICTS } from '../const/districts.const'
import { REGION_NAMES } from '../const/map.const'
import { province } from './map.utils'

// The provider text is only a transient lookup key. Return a catalog entry, never a provider address.
export function registrationArea(hit: Pick<Hit, 'address'|'roadAddress'>) {
    let fallback = ''
    for (const value of [hit.roadAddress, hit.address]) {
        const [prefix, ...rest] = value.trim().replace(/^대한민국\s+/, '').split(/\s+/)
        const key = prefix === '전남광주통합특별시'
            ? (DISTRICTS.광주.includes(rest[0]) ? '광주' : '전남') : province(prefix)
        const region = REGION_NAMES.find(name => name === key)
        if (!region || !Object.hasOwn(DISTRICTS,region)) continue
        const names = DISTRICTS[region]
        const district = names.find(name => name === rest.slice(0,2).join(' ')) ??
            names.find(name => name === rest[0])
        if (district) return region + ' ' + district
        fallback ||= region
    }
    return fallback
}

export function suggestedCategory(hit: Pick<Hit, 'category'|'categoryHint'>) {
    if (hit.category) return hit.category
    const hint = hit.categoryHint.split('>').map(value => value.trim())
    if (hint.some(value => /^(카페|커피전문점|커피숍|디저트카페|찻집)$/.test(value))) return 'cafe'
    if (hint[0] === '음식점') return 'restaurant'
    if (hint.some(value => /^(관광명소|관광지|박물관|미술관|영화관|전시관|테마파크|공연장|공원|볼링장|방탈출카페|체험학습장)$/.test(value))) return 'activity'
    return null
}

export function recordName(query: string, area: string) {
    const text = query.trim()
    // Normalize only for comparison. Keep the user's spelling and spacing in a real title.
    const normalized = text.replace(/^대한민국\s+/, '').replace(/\s+/g, ' ')
    const [first, ...rest] = normalized.split(' ')
    const region = province(first)
    if (region && (!rest.length || DISTRICTS[region]?.includes(rest.join(' ')))) return ''
    const [, ...parts] = area.split(' ')
    if (parts.length && [parts.join(' '),area,...parts].includes(normalized)) return ''
    return text.slice(0,80)
}
