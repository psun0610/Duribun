import type { Place } from '../../types'
import type { RankingBy } from '../types/ranking.types'

export const venueKey = (p:Place) => p.venueId || p.providerId || p.id
const valid = (n?:number|null):n is number => typeof n==='number' && n>=0.5 && n<=5

export function visitScore(p:Place, by:RankingBy='average') {
    if (p.kind!=='visited' || !p.myRated || !p.partnerRated || !valid(p.average)) return null
    const score=by==='mine' ? p.myRating ?? p.myReview?.rating
        : by==='partner' ? p.partnerRating ?? p.partnerReview?.rating : p.average
    return valid(score) ? score : null
}

// Sum published tenths as integers. Round the final mean only once.
export function meanScore(values:readonly (number|null|undefined)[]) {
    let sum=0, count=0
    for (const value of values) {
        if (!valid(value)) continue
        sum+=Math.round(value*10)
        count++
    }
    return count ? {score:Math.round(sum/count)/10,count} : null
}

export function venueScores(places:readonly Place[],by:RankingBy='average') {
    const groups=new Map<string,number[]>()
    for (const p of places) {
        const score=visitScore(p,by)
        if (score===null) continue
        const key=venueKey(p)
        const scores=groups.get(key)
        if (scores) scores.push(score)
        else groups.set(key,[score])
    }
    const result=new Map<string,number>()
    for (const [key,values] of groups) result.set(key,meanScore(values)!.score)
    return result
}

// History exposes only the joint average. Never substitute an individual rating.
export function venueSummary(place:Place, list:readonly Place[]=[]) {
    const values=place.visits
        ? place.visits.map(v=>v.id===place.id ? visitScore(place) : v.average)
        : list.filter(p=>p.kind==='visited' && venueKey(p)===venueKey(place)).map(p=>visitScore(p))
    return values.length>1 ? {average:meanScore(values)} : null
}
