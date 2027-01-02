import { coordinates, kakaoHit } from './kakao'
import { recordUsage } from './usage'
import type { AddressOption, Hit, Pin, Place, Result } from './types'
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
async function request(mode: 'keyword' | 'address', query: string, key: string, page = 1, signal?: AbortSignal, analysis:'similar'|'exact'='exact') {
    const url = new URL('/v2/local/search/' + mode + '.json',
        process.env.KAKAO_LOCAL_API_BASE_URL || 'https://dapi.kakao.com')
    if (process.env.NODE_ENV === 'production' && url.origin !== 'https://dapi.kakao.com') {
        throw Error('Unexpected provider')
    }
    url.searchParams.set('query', query)
    url.searchParams.set('size', String(pageSize))
    if (mode === 'address') url.searchParams.set('analyze_type', analysis)
    else url.searchParams.set('page', String(page))
    const timeout = AbortSignal.timeout(3500)
    if (signal?.aborted) throw signal.reason
    recordUsage(mode)
    const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        headers: { Authorization: 'KakaoAK ' + key },
    })
    if (!response.ok) return { error: response.status === 429 ? 'rate_limit' : 'unavailable' }
    const { documents, meta } = await response.json()
    if (!Array.isArray(documents)) throw Error('Invalid response')
    const hasMore = mode === 'keyword' && meta?.is_end === false && page < maxKeywordPage &&
        (meta.pageable_count == null || page * pageSize < meta.pageable_count)
    return { documents: documents as Document[], hasMore }
}

export async function searchKakao(query: string, page: number, signal?: AbortSignal): Promise<Result> {
    const key = process.env.KAKAO_REST_API_KEY
    if (!key) return { ok:false, error:'unavailable' }
    try {
        const result = await request('keyword', query, key, page, signal)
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

export async function addressLocation(address: string, signal?: AbortSignal): Promise<Result> {
    const normalized = addressKey(address)
    if (!normalized) return { ok:false, error:'not_found' }
    const key = process.env.KAKAO_REST_API_KEY
    if (!key) return { ok:false, error:'unavailable' }
    try {
        const result = await request('address', address, key, 1, signal)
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
export function prepareLookups(places: Place[], known: Set<string>, requested?: Set<string>) {
    const groups = new Map<string,Place[]>()
    for (const place of places) {
        if (place.userPlaceName) place.name = place.userPlaceName
        if (place.userRegionCode) place.region = place.userRegionCode
        if (place.autoCategory) place.category = 'pending'
        const query = place.liveQuery
        delete place.liveQuery
        if (!query || known.has(place.id)) continue
        if (requested) {
            // Only explicitly requested pins start journal lookups.
            place.live = 'loading'
            if (!requested.has(place.id)) continue
        }
        const key = (place.providerId ? 'k' : 'a') + query
        if (!groups.has(key)) groups.set(key, [])
        // Stream updates must not mutate a snapshot already handed to the reader.
        const target = requested ? { ...place } : place
        groups.get(key)!.push(target)
        target.live = 'missing'
        if (target.providerId) target.address = '장소 정보 확인 불가'
    }
    return [...groups].map(([key, records]) => ({ key, records, page:1 }))
}

export async function resolveLookups(batch: ReturnType<typeof prepareLookups>, signal?: AbortSignal, budget=Infinity) {
    const pending = [...batch]
    let limited = false
    const deadline = Date.now() + 4500
    async function work() {
        while (!signal?.aborted && !limited && Date.now() < deadline && pending.length && budget>0) {
            // Reserve before awaiting. All workers and follow-up pages share this batch limit.
            budget--
            const { key, records, page } = pending.shift()!
            const response = key.startsWith('k')
                ? await searchKakao(key.slice(1), page, signal)
                : await addressLocation(key.slice(1), signal)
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
                    // A moved branch must not put a pin in a different user-selected region.
                    if (place.userRegionCode && province(hit.roadAddress || hit.address) !== place.userRegionCode) continue
                    if (place.autoCategory && !place.categoryDeferred) place.category = suggestedCategory(hit) ?? 'pending'
                    place.liveName = hit.name
                    place.address = hit.roadAddress || hit.address
                    if (!place.userRegionCode) place.region = province(place.address) || '미상'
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
    return limited
}

export async function livePlaces(result: Result, known: Set<string>, locationId?: string) {
    // Private search terms are never fallback titles for older entries.
    if (result.items) prepareLookups(result.items, known, new Set())
    if (result.place) {
        if (locationId && locationId === result.place.id) {
            await resolveLookups(prepareLookups([result.place], known))
        } else {
            prepareLookups([result.place], known, new Set())
        }
    }
    return result
}

export async function pinAddress({latitude,longitude}:Pin):Promise<Result>{
    if(!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude<32 || latitude>39 ||
        longitude<124 || longitude>132.3)return {ok:false,error:'invalid'}
    const key=process.env.KAKAO_REST_API_KEY
    if(!key)return {ok:false,error:'unavailable'}
    try{
        const url=new URL('/v2/local/geo/coord2address.json',process.env.KAKAO_LOCAL_API_BASE_URL || 'https://dapi.kakao.com')
        if(process.env.NODE_ENV==='production' && url.origin!=='https://dapi.kakao.com')throw Error('Unexpected provider')
        url.searchParams.set('x',String(longitude))
        url.searchParams.set('y',String(latitude))
        recordUsage('address')
        const response=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(3500),
            headers:{Authorization:'KakaoAK '+key}})
        if(!response.ok)return {ok:false,error:response.status===429?'rate_limit':'unavailable'}
        const doc=(await response.json()).documents?.[0]
        const address=doc?.road_address?.address_name || doc?.address?.address_name
        if(typeof address!=='string'||!address.trim())return {ok:false,error:'not_found'}
        return {ok:true,location:{latitude,longitude,address,source:'address',category:null}}
    }catch{return {ok:false,error:'unavailable'}}
}

// Partial addresses are for interactive selection only. Exact verification on
// registration and on subsequent live lookups is intentionally independent.
export async function searchAddresses(query:string,region:string):Promise<Result>{
    const key=process.env.KAKAO_REST_API_KEY
    if(!key)return {ok:false,error:'unavailable'}
    try{
        const choices=new Map<string,AddressOption>()
        for(const mode of ['address','keyword'] as const){
            const result=await request(mode,query,key,1,undefined,'similar')
            if(!result.documents)return {ok:false,error:result.error}
            for(const doc of result.documents){
                const pin=coordinates(doc)
                const road=doc.road_address?.address_name || doc.road_address_name
                const lot=doc.address?.address_name || doc.address_name
                const address=road || lot
                if(!pin || typeof address!=='string' || address.length>150 || province(address)!==region)continue
                const precise=!!addressKey(address) && !['ROAD','REGION'].includes(doc.address_type)
                if(!choices.has(address))choices.set(address,{
                    ...pin,address,precise,
                    subtitle:mode==='keyword' ? doc.place_name : lot!==address ? lot : undefined,
                })
            }
            if(choices.size)break
        }
        return {ok:true,addresses:[...choices.values()].sort((a,b)=>Number(b.precise)-Number(a.precise))}
    }catch{return {ok:false,error:'unavailable'}}
}
