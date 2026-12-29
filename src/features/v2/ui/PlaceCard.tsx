import { Button } from '@/components/ui/Button'
import { PUSH_COPY } from './const/push.const'
import pushStyles from './Push.module.scss'
import { useContext, useState } from 'react'
import { Spinner } from '@/components/ui/Spinner'
import { ReviewTransfer } from './hooks/useReviewTransfer'
import { ChevronRight, Clock3, Heart, Mail } from 'lucide-react'

import { photoUrl } from '../types'
import type { PlaceCardProps, Target } from './types/ui.types'
import { categories } from './const/journal.const'
import { dayInKorea, message, formatDay } from './utils/journal.utils'
import { labelPending, placeName, placeRegion, shortRegion, visitDate } from './utils/places.utils'
import { PLACE_LOADING, PlaceSkeleton, Skeleton } from './Skeleton'
import { SkeletonImage } from './SkeletonImage'
import { Art } from './Art'
import styles from './Journal.module.scss'

interface Props extends PlaceCardProps {
    list?: boolean
    detail: (target:Target) => void
}

export const PlacePhoto = ({place,session,large,priority}:PlaceCardProps & {large?:boolean;priority?:boolean}) => {
    const {id,thumbnail,category} = place
    const [broken,setBroken] = useState('')
    const transfer = useContext(ReviewTransfer)?.transfer
    if (transfer?.job.place.id===id && !transfer.error) {
        return <span className={styles.photoSaving} aria-label="후기 저장 중" role="status"><Spinner/></span>
    }
    const size = large ? 640 : 220
    if (!thumbnail || broken === thumbnail) return labelPending(place) ? <Skeleton variant="image"/> : <Art category={category}/>
    return <SkeletonImage src={(session.api.photo ?? photoUrl)(thumbnail,!large)} unoptimized width={size} height={size}
        hold={labelPending(place)} alt="" draggable={false} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setBroken(thumbnail)}/>
}

export const LegacyCard = ({session,place,detail}:Props) => {
    const [error,setError] = useState('')
    const loading = labelPending(place)
    const save = async () => {
        const result = await session.save('interest',{id:place.id,value:true})
        if (!result.ok) setError(message(result))
    }
    return <article className={styles.candidate} ref={session.api.demand?.watch(place)}>
        <div className={styles.placeHeading} aria-busy={loading || undefined}>
            {loading ? <span className={styles.legacyPhoto}><Skeleton variant="image"/></span> : <Art category={place.category}/>}
            <div>
                <h2 aria-label={loading ? PLACE_LOADING : undefined}>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</h2>
                <small>{loading ? <PlaceSkeleton field="region"/> : <>{categories[place.category]}&ensp;{place.userRegionCode || place.address}</>}</small>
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
    const loading = labelPending(place)
    const activity = !myRated && partnerRated ? '내 차례' : ''
    const fresh = activity && session.push?.fresh.turns.has(id)
    const unreadReview = myRated && partnerRated && session.push?.fresh.reviews.has(id)
    const unreadLabel = unreadReview ? '미확인 후기' : fresh && PUSH_COPY.newActivity
    const label = activity && <small className={pushStyles.activity} data-new={!!fresh}>
        {fresh && <span className={pushStyles.badge} aria-hidden/>}{activity}
    </small>
    const status = !myRated ? '내 차례' : !partnerRated ? '상대 후기 기다리는 중'
        : average == null ? '둘 다 썼어요' : '둘의 평균 ' + average.toFixed(1) + '점'
    const scored = myRated && partnerRated && average != null
    return <Button variant="neutral" className={list ? styles.listItem : styles.tile} onClick={() => detail({id})}
        ref={session.api.demand?.watch(place)}
        aria-busy={loading || undefined}
        aria-label={[...(loading ? [PLACE_LOADING] : [name,region,formatDay(place.date)]),unreadLabel,status].filter(Boolean).join(', ')}>
        <span className={styles.thumbnail}>
            <PlacePhoto session={session} place={place}/>
            {unreadReview && <span className={pushStyles.reviewDot} aria-hidden/>}
            {(!list || !scored) && <span className={styles.seal} aria-hidden data-seal={!myRated ? 'turn' : partnerRated ? 'done' : 'wait'}>
                {!myRated ? <Mail size={15}/> : !partnerRated ? <Clock3 size={15}/>
                    : <><Heart size={13}/>{average?.toFixed(1)}</>}
            </span>}
        </span>
        <span className={styles.summary}>
            <b>{loading ? <PlaceSkeleton field="name"/> : name}</b>
            <small>{loading ? <PlaceSkeleton field="meta"/> :
                <>{list ? region?.replace(/^서울(?:특별시)? /,'') : shortRegion(place)}　{visitDate(place.date,dayInKorea())}</>}</small>
            {list ? !activity && !scored && <small>{status}</small> : label}
        </span>
        {list && scored && <strong className={styles.visitScore}><Heart size={15} aria-hidden fill="currentColor"/>{average.toFixed(1)}</strong>}
        {list && label}
        {list && <ChevronRight size={16}/>}
    </Button>
}
