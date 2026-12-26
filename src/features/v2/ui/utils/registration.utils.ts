import type { Hit, Result } from '../../types'

export function suggestedCategory(hit: Pick<Hit, 'category'|'categoryHint'>) {
    if (hit.category) return hit.category
    const hint = hit.categoryHint.split('>').map(value => value.trim())
    if (hint.some(value => /^(카페|커피전문점|커피숍|디저트카페|찻집)$/.test(value))) return 'cafe'
    if (hint[0] === '음식점') return 'restaurant'
    if (hint.some(value => activities.has(value))) return 'activity'
    return null
}

// Match Kakao category segments, never a word in the business name.
const activities = new Set([
    '관광명소','관광지','박물관','미술관','영화관','전시관','전시장','테마파크','놀이공원','공연장',
    '공원','수목원','식물원','동물원','아쿠아리움','해수욕장','해변','산책로','둘레길','전망대','유원지',
    '볼링장','방탈출카페','체험학습장','공방','보드게임카페','만화카페','오락실','노래방','당구장',
    '클라이밍','실내암벽등반','스케이트장','롤러장','수영장','스키장','야구장','축구장','워터파크',
    '복합문화공간','소극장','연극극장','문화재','캠핑장','글램핑','서점','복합쇼핑몰','쇼핑몰','아울렛','백화점',
])

export function appendPlaces(previous: Result | undefined, page: Result): Result {
    const places = new Map(previous?.hits?.map(hit => [hit.providerId,hit]))
    for (const hit of page.hits ?? []) {
        if (places.has(hit.providerId) || !suggestedCategory(hit)) continue
        places.set(hit.providerId,hit)
    }
    const matches = new Map(previous?.matches?.map(row => [row.providerId,row]))
    for (const row of page.matches ?? []) {
        if (row.providerId && places.has(row.providerId)) matches.set(row.providerId,row)
    }
    return {ok:true, hits:[...places.values()], matches:[...matches.values()], nextPage:page.nextPage}
}
