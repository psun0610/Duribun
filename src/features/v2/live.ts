import { coordinates, kakaoHit } from './kakao'
import type { Hit, Place, Result } from './types'
import { suggestedCategory } from './ui/utils/registration.utils'
import { province } from './ui/utils/map.utils'

const pageSize = 15
// Kakao exposes at most 45 keyword results, even for a larger total_count.
export const maxKeywordPage = Math.ceil(45 / pageSize)

type Document = Record<string,string> & {
    x: string
    y: string
    road_address?: { address_name: string }
    address?: { address_name: string }
}

// Never put search responses in a process cache, logs, or the database.
async function request(mode: 'keyword' | 'address', query: string, key: string, page = 1) {
    const url = new URL('/v2/local/search/' + mode + '.json',
        process.env.KAKAO_LOCAL_API_BASE_URL || 'https://dapi.kakao.com')
    if (process.env.NODE_ENV === 'production' && url.origin !== 'https://dapi.kakao.com') {
        throw Error('Unexpected provider')
    }
    url.searchParams.set('query', query)
    url.searchParams.set('size', String(pageSize))
    if (mode === 'address') url.searchParams.set('analyze_type', 'exact')
    else url.searchParams.set('page', String(page))
    const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(3500),
        headers: { Authorization: 'KakaoAK ' + key },
    })
    if (!response.ok) return { error: response.status === 429 ? 'rate_limit' : 'unavailable' }
    const { documents, meta } = await response.json()
    if (!Array.isArray(documents)) throw Error('Invalid response')
    const hasMore = mode === 'keyword' && meta?.is_end === false && page < maxKeywordPage &&
        (meta.pageable_count == null || page * pageSize < meta.pageable_count)
    return { documents: documents as Document[], hasMore }
}

export async function searchKakao(query: string, page: number): Promise<Result> {
    const key = process.env.KAKAO_REST_API_KEY
    if (!key) return { ok:false, error:'unavailable' }
    try {
        const result = await request('keyword', query, key, page)
        if (!result.documents) return { ok:false, error:result.error }
        const hits = result.documents.map(doc => kakaoHit(doc, key, query))
            .filter((hit): hit is Hit => !!hit && /^\d+$/.test(hit.providerId))
        return result.hasMore ? { ok:true, hits, nextPage:page + 1 } : { ok:true, hits }
    } catch {
        return { ok:false, error:'unavailable' }
    }
}

function addressKey(input: string) {
    const text = input.trim().normalize('NFC').replace(/^대한민국\s+/, '').replace(/\s+/g, ' ')
    const area = province(text)
    if (!area || !/ (?:산 ?)?\d+(?:-\d+)?$/.test(text)) return ''
    const parts = text.split(' ').slice(1)
    if (parts.length < (area === '세종' ? 2 : 3)) return ''
    return area + ' ' + parts.join(' ').replace(/ 산 (\d)/, ' 산$1')
}

export async function addressLocation(address: string): Promise<Result> {
    const normalized = addressKey(address)
    if (!normalized) return { ok:false, error:'not_found' }
    const key = process.env.KAKAO_REST_API_KEY
    if (!key) return { ok:false, error:'unavailable' }
    try {
        const result = await request('address', address, key)
        if (!result.documents) return { ok:false, error:result.error }
        const matches = result.documents.filter(doc =>
            [doc.address_name, doc.road_address?.address_name, doc.address?.address_name]
                .some(value => value && addressKey(value) === normalized))
        if (matches.length > 1) return { ok:false, error:'ambiguous' }
        const point = matches.length && coordinates(matches[0])
        if (!point) return { ok:false, error:'not_found' }
        return {ok:true, location:{...point, source:'address', address, category:null}}
    } catch {
        return { ok:false, error:'unavailable' }
    }
}

// Only resolve records the authenticated RPC returned. Deduplicate queries
// within this request, and never resolve a changed result by its rank or title.
export async function livePlaces(result: Result, known: Set<string>) {
    const places = result.items ?? (result.place ? [result.place] : [])
    const groups = new Map<string,Place[]>()
    for (const place of places) {
        if (place.autoCategory) place.category = 'pending'
        const query = place.liveQuery
        delete place.liveQuery
        if (!query || known.has(place.id)) continue
        const key = (place.providerId ? 'k' : 'a') + query
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key)!.push(place)
        place.live = 'missing'
        if (place.providerId) place.address = '장소 정보 확인 불가'
    }
    const pending = [...groups].map(([key, records]) => ({ key, records, page:1 }))
    let limited = false
    const deadline = Date.now() + 4500
    async function work() {
        while (!limited && Date.now() < deadline && pending.length) {
            const { key, records, page } = pending.shift()!
            const response = key.startsWith('k')
                ? await searchKakao(key.slice(1), page)
                : await addressLocation(key.slice(1))
            if (!response.ok) {
                if (response.error === 'rate_limit') limited = true
                continue
            }
            const unmatched: Place[] = []
            for (const place of records) {
                const hit = response.hits?.find(item => item.providerId === place.providerId)
                const data = hit ?? response.location
                if (!data) {
                    unmatched.push(place)
                    continue
                }
                if (hit) {
                    if (place.autoCategory) place.category = suggestedCategory(hit) ?? 'pending'
                    place.name = hit.name
                    place.address = hit.roadAddress || hit.address
                    place.region = province(place.address) || '미상'
                }
                if (data.latitude != null && data.longitude != null) {
                    place.latitude = data.latitude
                    place.longitude = data.longitude
                    place.live = 'found'
                }
            }
            // Let first pages and address lookups run before any follow-up requests.
            if (response.nextPage && unmatched.length) {
                pending.push({ key, records:unmatched, page:response.nextPage })
            }
        }
    }
    await Promise.all(Array.from({length:Math.min(4,pending.length)}, work))
    return result
}
