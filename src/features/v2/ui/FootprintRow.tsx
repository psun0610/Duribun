import { venueKey } from './utils/venueScores'
import { Button } from '@/components/ui/Button'
import { CalendarDays, MapPin } from 'lucide-react'
import { PlacePhoto } from './PlaceCard'
import { PendingReview } from './PendingReview'
import { PairScore } from './PairScore'
import type { PlaceCardProps, MapViewProps } from './types/ui.types'
import { dayInKorea } from './utils/journal.utils'
import { placeName, visitDate } from './utils/places.utils'
import { district, regionOf } from './utils/map.utils'
import push from './Push.module.scss'
import s from './MapView.module.scss'

export function FootprintRow({place,session,onOpen,scores}:PlaceCardProps & {scores:ReadonlyMap<string,number>} & Pick<MapViewProps,'onOpen'>) {
    const {self,partner}=session.state
    const {myRated,partnerRated,id}=place
    const both=myRated && partnerRated
    const rating=scores.get(venueKey(place))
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
                    <span><CalendarDays aria-hidden/>{visitDate(place.date,dayInKorea())}</span>
                </small>
                <span className={s.reviews}>
                    <span className={s.snippet}>
                        <b>{self?.displayName || '나'}</b>
                        {myRated ? <span>{place.preview || place.myReview?.comment || '별점만 남겼어요'}</span> : <PendingReview className={s.pendingReview} label="아직 안 썼어요"/>}
                    </span>
                    <span className={s.snippet}>
                        <b>{partner?.displayName || '상대'}</b>
                        {both || (place.optionalRevisit && partnerRated) ? <span>{place.partnerPreview || place.partnerReview?.comment || '별점만 남겼어요'}</span>
                            : partnerRated ? <span className={s.privateReview} role="img" aria-label="비공개 후기"
                                />
                            : place.optionalRevisit ? <small>후기 없음</small> : <PendingReview className={s.pendingReview} label="기다리는 중"/>}
                    </span>
                </span>
            </span>
            {rating!=null && <b className={s.score}><PairScore score={rating}/></b>}
        </Button>
    </article>
}
