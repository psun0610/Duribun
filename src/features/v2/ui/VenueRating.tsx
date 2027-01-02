import type { venueSummary } from './utils/venueScores'
import { PairScore } from './PairScore'
import s from './Visits.module.scss'

export type VenueSummary = ReturnType<typeof venueSummary>

export function VenueHeading({name,category,summary}:{
    name:string;category:string;summary?:VenueSummary
}) {
    const average=summary?.average
    return <span className={s.title}>
        <span className={s.venueName}>{name}</span>
        {average && <span className={s.venueRating} title="장소 평균">
            <PairScore score={average.score} compact label="장소 평균"/>
        </span>}
        <small className={s.category}>{category}</small>
    </span>
}
