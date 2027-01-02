import type { Kind, Place, Result } from '../../types'
import type { Api } from '../types/ui.types'
import { formatDay, unavailable } from './journal.utils'
import { isLocated } from './map.utils'
import { categories } from '../const/journal.const'

export const placeName = (place: Place) => place.userPlaceName || place.name
export const placeRegion = (place: Place) => place.userRegionCode || place.region
export const matchesPlace = (place: Place, term: string) => {
    const address = place.providerId ? '' : place.address
    return [placeName(place), placeRegion(place), address, categories[place.category]]
        .filter(Boolean).join(' ').toLowerCase().includes(term)
}

const recordedTime = (place:Place) => {
    const time = Date.parse(place.recordedAt ?? '')
    return Number.isFinite(time) ? time : -Infinity
}

// Candidate list and delta responses can arrive in heart-priority order.
export const comparePickRegistration = (a:Place, b:Place) =>
    recordedTime(b) - recordedTime(a) || a.id.localeCompare(b.id)

// Compare registration and visible review times, never the order of hearts or edits.
export const latestRecord = (visits:Place[], picks:Place[]) => {
    let found:Place|undefined
    let authored:Place|undefined
    let newest = -Infinity
    let authoredTime = -Infinity
    for (const place of [...visits,...picks]) {
        if (place.kind==='legacy') continue
        const stamp = recordedTime(place)
        // Probe only the latest authored fallback. A failed pin must not
        // start a chain of lookups through every undated record.
        if (place.live && (!authored || stamp>authoredTime)) {
            authored = place
            authoredTime = stamp
        }
        if (!isLocated(place)) continue
        if (!found || stamp>newest) {
            found = place
            newest = stamp
        }
    }
    return authored?.live==='loading' && (!found || authoredTime > newest) ? authored : found
}

// Do not draw or aggregate a partial list. A concurrent deletion or insertion
// between offset pages must not bias the result or duplicate a place.
export const loadPlaces = async (api:Api, kind:Kind, cancelled = () => false): Promise<Result> => {
    const items: Place[] = []
    const ids = new Set<string>()
    let total: number | undefined
    while (!cancelled()) {
        const page = await api.run('list', {kind, filter:'all', offset:items.length}).catch(unavailable)
        if (!page.ok) return page
        if (!page.items || (!page.items.length && page.hasMore)) return unavailable()
        total ??= page.total
        if (page.total !== total) return {ok:false,error:'conflict'}
        for (const place of page.items) {
            if (ids.has(place.id) || place.kind !== kind) return {ok:false,error:'conflict'}
            ids.add(place.id)
            items.push(place)
        }
        if (!page.hasMore) {
            if (total !== undefined && items.length !== total) return {ok:false,error:'conflict'}
            return {...page,items:kind === 'candidate' ? items.filter(p => p.mine || p.partner) : items}
        }
    }
    return unavailable()
}

export const picks = (place:Place) => place.mine ? place.partner ? 'both' : 'mine' : 'partner'

export const matchesPick = (place:Place, segment:'all' | 'both' | 'mine' | 'partner') => {
    if (segment === 'all') return place.mine || place.partner
    if (segment === 'both') return place.mine && place.partner
    return place[segment]
}

export const drawPool = (places:Place[]) => {
    const candidates = places.filter(p => p.kind === 'candidate' && (p.mine || p.partner))
    const both = candidates.filter(p => p.mine && p.partner)
    return both.length ? both : candidates
}

export const chooseDate = (pool:Place[], previous?:string, random = Math.random) => {
    const options = pool.length > 1 ? pool.filter(p => p.id !== previous) : pool
    return options.length ? options[Math.floor(random() * options.length)] : undefined
}

export const shortDate = (day:string | null) => day
    ? Number(day.slice(5,7)) + '월 ' + Number(day.slice(8,10)) + '일'
    : formatDay(null)

export { formatVisitDay as visitDate } from './journal.utils'

export const shortRegion = (place:Place) => placeRegion(place)?.replace(/^서울(?:특별시)? (.+)구$/, '$1') || '지역 미상'
