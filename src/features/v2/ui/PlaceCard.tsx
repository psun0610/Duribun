import { RatingDisplay } from '@/components/ui/RatingDisplay'
import { PairScore } from './PairScore'
import { Button } from '@/components/ui/Button'
import { PUSH_COPY } from './const/push.const'
import pushStyles from './Push.module.scss'
import { useContext, useState } from 'react'
import { Spinner } from '@/components/ui/Spinner'
import { ReviewTransfer } from './hooks/useReviewTransfer'
import { ChevronRight, Clock3, Mail } from 'lucide-react'

import { photoUrl } from '../types'
import type { PlaceCardProps, Target } from './types/ui.types'
import { categories } from './const/journal.const'
import { dayInKorea, message, formatVisitDay } from './utils/journal.utils'
import { placeName, placeRegion, shortRegion, visitDate } from './utils/places.utils'
import { SkeletonImage } from './SkeletonImage'
import { usePictureCategory } from './utils/SessionArtwork'
import { Art } from './Art'
import styles from './Journal.module.scss'

interface Props extends PlaceCardProps {
    list?: boolean
    detail: (target:Target) => void
}

export const PlacePhoto = ({place,session,large,priority}:PlaceCardProps & {large?:boolean;priority?:boolean}) => {
    const {id,thumbnail} = place
    const category=usePictureCategory(place)
    const [broken,setBroken] = useState('')
    const transfer = useContext(ReviewTransfer)?.transfer
    if (transfer?.job.place.id===id && !transfer.error) {
        return <span className={styles.photoSaving} aria-label="후기 저장 중" role="status"><Spinner/></span>
    }
    const size = large ? 640 : 220
    if (!thumbnail || broken === thumbnail) return <Art category={category}/>
    return <SkeletonImage src={(session.api.photo ?? photoUrl)(thumbnail,!large)} unoptimized width={size} height={size}
        alt="" draggable={false} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setBroken(thumbnail)}/>
}

export const LegacyCard = ({session,place,detail}:Props) => {
    const [error,setError] = useState('')
    const save = async () => {
        const result = await session.save('interest',{id:place.id,value:true})
        if (!result.ok) setError(message(result))
    }
    return <article className={styles.candidate}>
        <div className={styles.placeHeading}>
            <Art category={place.category}/>
            <div>
                <h2>{placeName(place)}</h2>
                <small>{<>{categories[place.category]}&ensp;{place.userRegionCode || place.address}</>}</small>
            </div>
        </div>
        <div className={styles.row}>
            <Button variant="neutral" disabled={session.busy} onClick={save}>데이트 픽에 두기</Button>
            <Button variant="neutral" disabled={session.busy} onClick={() => detail({id:place.id,visit:true})}>방문 확인</Button>
        </div>
        {error && <p role="alert">{error}</p>}
    </article>
}

export const PlaceCard = ({session,place,list,detail}:Props) => {
    const {id,myRated,partnerRated,average} = place
    const name = placeName(place)
    const region = placeRegion(place)
    const activity = !place.optionalRevisit && !myRated && partnerRated ? '내 차례' : ''
    const fresh = activity && session.push?.fresh.turns.has(id)
    const unreadReview = myRated && partnerRated && session.push?.fresh.reviews.has(id)
    const unreadLabel = unreadReview ? '미확인 후기' : fresh && PUSH_COPY.newActivity
    const label = activity && <small className={pushStyles.activity} data-new={!!fresh}>
        {fresh && <span className={pushStyles.badge} aria-hidden/>}{activity}
    </small>
    const status = place.optionalRevisit && average==null ? '후기 선택 사항' : !myRated ? '내 차례' : !partnerRated ? '상대 후기 기다리는 중'
        : average == null ? '둘 다 썼어요' : '둘의 평균 ' + average.toFixed(1) + '점'
    const mine=myRated && !partnerRated ? place.myReview?.rating ?? place.myRating : undefined
    const score=myRated && partnerRated ? average : mine
    const scored=score!=null
    return <Button variant="neutral" className={list ? styles.listItem : styles.tile} onClick={() => detail({id})}
        aria-label={[name,region,formatVisitDay(place.date),unreadLabel,mine!=null?'내 별점 '+mine.toFixed(1)+'점':status].filter(Boolean).join(', ')}>
        <span className={styles.thumbnail}>
            <PlacePhoto session={session} place={place}/>
            {unreadReview && <span className={pushStyles.reviewDot} aria-hidden/>}
            {!list && (!place.optionalRevisit || average!=null) && <span className={styles.seal} aria-hidden data-seal={!myRated ? 'turn' : partnerRated ? 'done' : 'wait'}>
                {!myRated ? <Mail size={15}/> : !partnerRated ? <Clock3 size={15}/>
                    : average==null ? null : <PairScore score={average} compact/>}
            </span>}
        </span>
        <span className={styles.summary}>
            <b>{name}</b>
            <small>{<>{list ? region?.replace(/^서울(?:특별시)? /,'') : shortRegion(place)}　{visitDate(place.date,dayInKorea())}</>}</small>
            {!list && label}
        </span>
        {list && scored && <strong className={styles.visitScore}>{mine!=null && <small>내 별점</small>}{mine!=null ? <RatingDisplay icon="star" score={score} size={15} filled/> : <PairScore score={score} compact/>}</strong>}
        {list && fresh && <span className={pushStyles.badge} aria-label={unreadLabel || undefined}/>}
        {list && <ChevronRight size={16}/>}
    </Button>
}
