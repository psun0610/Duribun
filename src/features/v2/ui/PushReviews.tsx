import { PlaceCard } from './PlaceCard'
import type { PlaceList, Session, Target } from './types/ui.types'
import type { PushDestination } from './types/push.types'
import { PUSH_COPY } from './const/push.const'
import { reviewBatch } from './utils/push.utils'
import { ListState } from './Collection'
import { Modal } from './Modal'
import { Skeleton } from './Skeleton'
import styles from './Push.module.scss'

interface PushReviewsProps {
    session: Session
    data: PlaceList
    batch: PushDestination
    detail: (target: Target) => void
    close: () => void
}

export const PushReviews = ({session, data, batch, detail, close}: PushReviewsProps) => {
    const places = reviewBatch(batch, data.places)
    const write = batch.kind === 2
    return <Modal className={styles.batch} title={write ? PUSH_COPY.pending : PUSH_COPY.opened} close={close}>
        <ListState session={session} data={data}/>
        {!data.result && <Skeleton variant="list"/>}
        {data.result?.ok && !places.length && <p>{PUSH_COPY.expired}</p>}
        <div>
            {places.map(place => <PlaceCard key={place.id} session={session} place={place} list
                detail={() => detail({id:place.id, write, fromPush:true})}/>)}
        </div>
    </Modal>
}
