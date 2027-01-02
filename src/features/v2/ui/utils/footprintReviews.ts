import type { Place } from '../../types'
import { sortVisits } from './footprintSort'
import { venueKey } from './venueScores'

type Snippet = {
    rating?:number|null
    comment?:string|null
}
type Summary = {
    date:string|null
    mine?:Snippet
    partner?:Snippet
    optionalRevisit:boolean
    locked:boolean
}
export type Footprints = ReadonlyMap<string,Summary>

// Keep the visit date, both snippets and their visibility on the same visit.
export function footprintReviews(places:readonly Place[]):Footprints {
    const groups=new Map<string,Summary>()
    for(const p of sortVisits(places,'최신순')){
        if(p.kind!=='visited') continue
        const key=venueKey(p)
        if(groups.has(key)) continue
        const locked=!!p.partnerRated && !p.myRated && !p.optionalRevisit
        groups.set(key,{
            date:p.date ?? null, optionalRevisit:!!p.optionalRevisit, locked,
            mine:p.myRated ? {
                rating:p.myRating ?? p.myReview?.rating,
                comment:p.preview ?? p.myReview?.comment,
            } : undefined,
            partner:p.partnerRated && !locked ? {
                rating:p.partnerRating ?? p.partnerReview?.rating,
                comment:p.partnerPreview ?? p.partnerReview?.comment,
            } : undefined,
        })
    }
    return groups
}
