import { Button } from '@/components/ui/Button'

import type { CollectionProps } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { usePlaces } from './hooks/usePlaces'
import { LegacyCard } from './PlaceCard'
import { VirtualList } from './VirtualList'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export const ListState = ({session,data:{result,pending,interrupted,reload}}:Pick<CollectionProps,'session'|'data'>) => {
    if (pending) return result ? <p role="status" className={styles.sr}>{copy.loading}</p> : null
    if (interrupted) return <section className={styles.box}>
        <p role="alert">일부 장소 정보를 불러오지 못했어요.</p>
        <Button variant="neutral" onClick={() => void reload()}>다시 불러오기</Button>
    </section>
    if (result && !result.ok) return <section className={styles.box}>
        <p role="alert">{message(result)}</p>
        <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
    </section>
    return null
}

export const Legacy = ({session,detail}:Pick<CollectionProps,'session'|'detail'>) => {
    const data = usePlaces(session,'legacy')
    return <>
        <ListState session={session} data={data}/>
        {data.pending && !data.result && <Skeleton variant="list"/>}
        {data.result?.ok && !data.places.length && <p>확인할 기록이 없어요</p>}
        <VirtualList items={data.places} estimate={150}>
            {place => <LegacyCard key={place.id} session={session} place={place} detail={detail}/>}
        </VirtualList>
    </>
}
