import { Button } from '@/components/ui/Button'
import { useEffect } from 'react'
import { Bell, CheckCheck } from 'lucide-react'

import type { PlaceList, Session, Target } from './types/ui.types'
import type { PushDestination } from './types/push.types'
import { PUSH_COPY } from './const/push.const'
import { reviewBatch, unreadReviews } from './utils/push.utils'
import { PlaceCard } from './PlaceCard'
import { VirtualList } from './VirtualList'
import { ListState } from './Collection'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Skeleton } from './Skeleton'
import styles from './Push.module.scss'

interface ReviewSource {
    session: Session
    data: PlaceList
}

export const ReviewBell = ({session, data, open}: ReviewSource & {open: () => void}) => {
    const count = unreadReviews(data.places, session.push?.fresh.reviews).length
    const ready = data.result?.ok && (!session.push || session.push.value)
    return <Button size="icon" variant="neutral" type="button" className={styles.bell} aria-haspopup="dialog" onClick={open}
        aria-label={ready ? PUSH_COPY.opened + ' ' + count + '곳' : PUSH_COPY.opened}>
        <Bell size={21} aria-hidden/>
        {count > 0 && <span className={styles.reviewDot} aria-hidden/>}
    </Button>
}

interface PushReviewsProps extends ReviewSource {
    batch?: PushDestination
    detail: (target: Target) => void
    close: () => void
}

export const PushReviews = ({session, data, batch, detail, close}: PushReviewsProps) => {
    const {push} = session
    const write = batch?.kind === 2
    const reload = push?.reload
    useEffect(() => {
        if (!write) void reload?.()
    }, [reload, write])
    const places = write ? reviewBatch(batch, data.places)
        : unreadReviews(data.places, push?.fresh.reviews, batch?.targets)
    const failed = !write && push?.error === PUSH_COPY.loadError
    const loading = !data.result || (!write && push && !push.value && !failed)
    useEffect(()=>{
        if(!loading && !failed && data.result?.ok && !document.hidden)
            push?.screens.expose('bell',places.map(p=>p.id),write ? 2 : 3)
    },[push,loading,failed,data.result,places,write])
    return <BottomSheet className={styles.batch} title={write ? PUSH_COPY.pending : PUSH_COPY.opened} close={close}>
        <ListState session={session} data={data}/>
        {loading && <Skeleton variant="list"/>}
        {failed && <div>
            <p role="alert">{PUSH_COPY.reviewError}</p>
            <Button variant="neutral" type="button" onClick={push.reload}>다시 불러오기</Button>
        </div>}
        {data.result?.ok && !loading && !failed && !places.length && (write ? <p>{PUSH_COPY.expired}</p>
            : <p role="status" className={styles.caughtUp}>
                <CheckCheck size={31} aria-hidden/>{PUSH_COPY.caughtUp}
            </p>)}
        {!!places.length && <div>
            <VirtualList items={places} estimate={97}>
                {place => <PlaceCard key={place.id} session={session} place={place} list
                    detail={() => detail({id:place.id, write, fromPush:!!batch})}/>}
            </VirtualList>
        </div>}
    </BottomSheet>
}
