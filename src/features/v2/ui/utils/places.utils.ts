import type { Kind, Place, Result } from '../../types'
import type { Api } from '../types/ui.types'
import { unavailable } from './journal.utils'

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
    : '날짜 모름'

export const shortRegion = (place:Place) => place.region?.replace(/^서울(?:특별시)? (.+)구$/, '$1') || '지역 미상'
