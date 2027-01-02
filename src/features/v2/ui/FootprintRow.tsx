import { VenueBookmark } from './pairMemory/VenueBookmark'
import marks from './pairMemory/VenueBookmark.module.scss'
import type { Footprints } from './utils/footprintReviews'
import { venueKey } from './utils/venueScores'
import { Button } from '@/components/ui/Button'
import { CalendarDays, MapPin } from 'lucide-react'
import { PlacePhoto } from './PlaceCard'
import { PendingReview } from './PendingReview'
import { ReviewScore } from './ReviewScore'
import { PairScore } from './PairScore'
import type { PlaceCardProps, MapViewProps } from './types/ui.types'
import { dayInKorea } from './utils/journal.utils'
import { placeName, visitDate } from './utils/places.utils'
import { district, regionOf } from './utils/map.utils'
import push from './Push.module.scss'
import s from './MapView.module.scss'

export function FootprintRow({place,session,onOpen,scores,reviews}:PlaceCardProps & {scores:ReadonlyMap<string,number>;reviews:Footprints} & Pick<MapViewProps,'onOpen'>) {
    const {self,partner}=session.state
    const {myRated,partnerRated,id}=place
    const both=myRated && partnerRated
    const key=venueKey(place)
    const rating=scores.get(key)
    const summary=reviews.get(key)
    const fresh=both ? session.push?.fresh.reviews.has(id) : !myRated && session.push?.fresh.turns.has(id)
    const location=[regionOf(place),district(place)].filter(Boolean).join(' ') || place.address
    return <article className={s.row} data-visit={id}>
        <Button variant="custom" type="button" onClick={()=>onOpen(id)}>
            <span className={s.thumb}>
                <PlacePhoto session={session} place={place}/>
                {fresh && <span className={push.reviewDot} role="img" aria-label={both?'미확인 후기':'새 소식'}/>}
            </span>
            <span className={s.copy}>
                <strong>{placeName(place)}</strong>
                <small className={s.visitMeta}>
                    {location && <span><MapPin aria-hidden/><span>{location}</span></span>}
                    <span><CalendarDays aria-hidden/>{visitDate(summary?.date ?? place.date,dayInKorea())}</span>
                </small>
                <span className={s.reviews}>
                    <span className={s.snippet}>
                        <b>{self?.displayName || '나'}</b>
                        {summary?.mine ? <ReviewScore value={summary.mine.rating} comment={summary.mine.comment}/> : summary?.optionalRevisit ? <small>후기 없음</small> : <span className={s.pendingIcon} role="img" aria-label="내 후기 미작성"><PendingReview className={s.pendingReview}/></span>}
                    </span>
                    <span className={s.snippet}>
                        <b>{partner?.displayName || '상대'}</b>
                        {summary?.partner ? <ReviewScore value={summary.partner.rating} comment={summary.partner.comment}/>
                            : summary?.locked ? <span className={s.privateReview} role="img" aria-label="비공개 후기"
                                />
                            : summary?.optionalRevisit ? <small>후기 없음</small> : <span className={s.pendingIcon} role="img" aria-label="상대 후기 대기 중"><PendingReview className={s.pendingReview}/></span>}
                    </span>
                </span>
            </span>
            {rating!=null && <b className={s.score}><PairScore score={rating}/></b>}
        </Button>
        <div className={marks.anchor}><VenueBookmark session={session} place={place} photo/></div>
    </article>
}
