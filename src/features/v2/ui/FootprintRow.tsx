import { Button } from '@/components/ui/Button'
import { CalendarDays, MapPin } from 'lucide-react'
import { PlacePhoto } from './PlaceCard'
import { PairMark } from './PairMark'
import type { PlaceCardProps, MapViewProps } from './types/ui.types'
import { dayInKorea } from './utils/journal.utils'
import { placeName, visitDate } from './utils/places.utils'
import { district, regionOf } from './utils/map.utils'
import push from './Push.module.scss'
import s from './MapView.module.scss'

function PendingReview({label}:{label:string}) {
    return <svg className={s.pendingReview} role="img" aria-label={label} viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2.5h12q1 0 1 1c0 4.7-3.2 6.7-5.1 8.5C15.8 13.8 19 15.8 19 20.5q0 1-1 1H6q-1 0-1-1c0-4.7 3.2-6.7 5.1-8.5C8.2 10.2 5 8.2 5 3.5q0-1 1-1Z"/>
        <path d="M9 17.8Q12 14 15 17.8"/>
    </svg>
}

export function FootprintRow({place,session,onOpen}:PlaceCardProps & Pick<MapViewProps,'onOpen'>) {
    const {self,partner}=session.state
    const {myRated,partnerRated,id}=place
    const both=myRated && partnerRated
    const rating=both ? place.average : myRated ? place.myRating ?? place.myReview?.rating : null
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
                        {myRated ? <span>{place.preview || place.myReview?.comment || '별점만 남겼어요'}</span> : <PendingReview label="아직 안 썼어요"/>}
                    </span>
                    <span className={s.snippet}>
                        <b>{partner?.displayName || '상대'}</b>
                        {both ? <span>{place.partnerPreview || place.partnerReview?.comment || '별점만 남겼어요'}</span>
                            : partnerRated ? <span className={s.privateReview} role="img" aria-label="비공개 후기"
                                />
                            : <PendingReview label="기다리는 중"/>}
                    </span>
                </span>
            </span>
            {rating!=null && <b className={s.score} role="img" aria-label={(both?'둘의 평균 ':'내 별점 ')+rating.toFixed(1)+'점'}>
                <span aria-hidden data-score data-interest={both?'both':'mine'}>
                    <PairMark kind="star" state={both?'both':'mine'} partner={both}/>
                </span>
                {rating.toFixed(1)}
            </b>}
        </Button>
    </article>
}
