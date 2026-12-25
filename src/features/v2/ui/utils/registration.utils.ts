import type { Hit } from '../../types'

export function suggestedCategory(hit: Pick<Hit, 'category'|'categoryHint'>) {
    if (hit.category) return hit.category
    const hint = hit.categoryHint.split('>').map(value => value.trim())
    if (hint.some(value => /^(카페|커피전문점|커피숍|디저트카페|찻집)$/.test(value))) return 'cafe'
    if (hint[0] === '음식점') return 'restaurant'
    if (hint.some(value => /^(관광명소|관광지|박물관|미술관|영화관|전시관|테마파크|공연장|공원|볼링장|방탈출카페|체험학습장)$/.test(value))) return 'activity'
    return null
}
