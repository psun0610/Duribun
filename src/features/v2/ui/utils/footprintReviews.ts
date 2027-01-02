import type { Place } from '../../types'
import { venueKey } from './venueScores'

type Snippet = {
    rating?:number|null
    comment?:string|null
    at:string
    id:string
}
type Summary = {
    date:string|null
    mine?:Snippet
    partner?:Snippet
    locked:boolean
}
export type Footprints = ReadonlyMap<string,Summary>

function latest(previous:Snippet|undefined, entry:Snippet) {
    if (!previous) return entry
    const difference=Date.parse(entry.at)-Date.parse(previous.at)
    if (difference) return difference>0 ? entry : previous
    return entry.at>previous.at || (entry.at===previous.at && entry.id>previous.id) ? entry : previous
}

// Visit date and the two review creation times are independent. Only use a
// visit's own text and rating together, including rating-only reviews.
export function footprintReviews(places:readonly Place[]):Footprints {
    const groups=new Map<string,Summary>()
    for(const p of places){
        if(p.kind!=='visited') continue
        const key=venueKey(p)
        const item:Summary=groups.get(key) ?? {date:null,locked:false}
        if(p.date && (!item.date || p.date>item.date)) item.date=p.date
        const fallback=p.date ? p.date+'T'+(p.visitTime || '00:00')+'+09:00' : p.recordedAt ?? ''
        if(p.myRated) item.mine=latest(item.mine,{
            id:p.id,at:p.myReviewAt ?? fallback,rating:p.myRating ?? p.myReview?.rating,
            comment:p.preview ?? p.myReview?.comment,
        })
        if(p.partnerRated){
            if(p.myRated || p.optionalRevisit) item.partner=latest(item.partner,{
                id:p.id,at:p.partnerReviewAt ?? fallback,rating:p.partnerRating ?? p.partnerReview?.rating,
                comment:p.partnerPreview ?? p.partnerReview?.comment,
            })
            else item.locked=true
        }
        groups.set(key,item)
    }
    return groups
}
