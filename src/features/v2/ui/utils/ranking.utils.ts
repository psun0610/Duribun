import type { Category, Place } from '../../types'
import type { RankingBy, RankingPeriod } from '../types/ranking.types'
import { dayInKorea } from './journal.utils'

import { venueKey, venueScores, visitScore } from './venueScores'

export const rankPlaces = (
    places: Place[], category: Category, period: RankingPeriod = 'all',
    by: RankingBy = 'average', today = dayInKorea(),
) => {
    const prefix = period === 'all' ? '' : today.slice(0, period === 'year' ? 4 : 7)
    const eligible=places.filter(p=>p.category===category && !p.autoCategory &&
        (!prefix || p.date?.startsWith(prefix)) && visitScore(p,by)!==null)
    const scores=venueScores(eligible,by)
    const seen=new Set<string>()
    eligible.sort((a,b)=>(b.date??'').localeCompare(a.date??'') || (b.visitTime??'').localeCompare(a.visitTime??''))
    const unique=eligible.flatMap(place=>{
        const key=venueKey(place)
        if(seen.has(key)) return []
        seen.add(key)
        return [{place,score:scores.get(key)!}]
    })
    unique.sort((a, b) => b.score - a.score || (b.place.date ?? '').localeCompare(a.place.date ?? '')
        || a.place.id.localeCompare(b.place.id))

    // Rank on the displayed precision. Joint first places are followed by third place.
    let rank = 0
    return unique.map(({ place, score }, index) => {
        if (score !== unique[index - 1]?.score) rank = index + 1
        return { place, rank, score }
    })
}
