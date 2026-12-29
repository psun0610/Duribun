import type { Category, Place } from '../../types'
import type { RankingBy, RankingPeriod } from '../types/ranking.types'
import { dayInKorea } from './journal.utils'

const isRating = (score?: number | null): score is number =>
    typeof score === 'number' && Number.isFinite(score) && score >= 0.5 && score <= 5

const rankingScore = (place: Place, by: RankingBy) => {
    if (place.kind !== 'visited' || place.autoCategory || !place.myRated || !place.partnerRated ||
        !isRating(place.average)) return null
    const score = by === 'mine' ? place.myRating ?? place.myReview?.rating
        : by === 'partner' ? place.partnerRating ?? place.partnerReview?.rating : place.average
    return isRating(score) ? Math.round(score * 10) / 10 : null
}

export const rankPlaces = (
    places: Place[], category: Category, period: RankingPeriod = 'all',
    by: RankingBy = 'average', today = dayInKorea(),
) => {
    const prefix = period === 'all' ? '' : today.slice(0, period === 'year' ? 4 : 7)
    const rows = places.flatMap(place => {
        if (place.category !== category || (prefix && !place.date?.startsWith(prefix))) return []
        const score = rankingScore(place, by)
        return score === null ? [] : [{ place, score }]
    })
    const seen=new Set<string>()
    rows.sort((a,b)=>(b.place.date??'').localeCompare(a.place.date??'') || (b.place.visitTime??'').localeCompare(a.place.visitTime??''))
    const unique=rows.filter(({place})=>{
        const key=place.venueId || place.providerId || place.id
        if(seen.has(key)) return false
        seen.add(key)
        return true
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
