import { Button } from '@/components/ui/Button'
import { Heart, Trophy } from 'lucide-react'

import { PlacePhoto } from './PlaceCard'
import { PLACE_LOADING, PlaceSkeleton } from './Skeleton'
import { VirtualList } from './VirtualList'
import type { RankingListProps } from './types/ranking.types'
import { RANKING_COPY as copy } from './const/ranking.const'
import { labelPending, placeName, placeRegion, visitDate } from './utils/places.utils'
import push from './Push.module.scss'
import styles from './Ranking.module.scss'

export const RankingList = ({ rows, session, detail, today, period, scoreLabel, reset }: RankingListProps) => {
    return <>
        {!rows.length && <div className={styles.empty}>
            <p>{period === 'all' ? copy.empty : copy.emptyPeriod}</p>
            {period !== 'all' && <Button variant="neutral" onClick={reset}>{copy.reset}</Button>}
        </div>}
        <VirtualList ordered items={rows} className={styles.list} estimate={113}>
            {({ place, rank, score }, index) => {
                const isTied = rows[index - 1]?.rank === rank || rows[index + 1]?.rank === rank
                const isWinner = rank === 1 && !isTied
                const isUnread = session.push?.fresh.reviews.has(place.id)
                const rankLabel = (isTied ? copy.shared + ' ' : '') + rank + '위'
                const date = visitDate(place.date, today)
                const loading = labelPending(place)
                const region = placeRegion(place)
                const label = [rankLabel, ...(loading ? [PLACE_LOADING] : [placeName(place), region, date]), scoreLabel + ' ' + score.toFixed(1) + '점',
                    isUnread && copy.unread].filter(Boolean).join(', ')
                return <Button variant="neutral" className={isWinner ? styles.winner : styles.row}
                    ref={session.api.demand?.watch(place)} aria-busy={loading || undefined}
                    onClick={() => detail({ id: place.id })} aria-label={label}>
                    <span className={styles.photo}>
                        <PlacePhoto place={place} session={session} large={isWinner}/>
                        {isWinner ? <span className={styles.prize}><Trophy size={20} aria-hidden/>{copy.first}</span>
                            : <span className={styles.rank}>
                                {isTied && <small>{copy.shared}</small>}{rank}
                            </span>}
                        {isUnread && !isWinner && <span className={push.reviewDot + ' ' + styles.dot} aria-hidden/>}
                    </span>
                    <span className={styles.name}>
                        <b>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</b>
                        <small>{loading ? <PlaceSkeleton field="meta"/> : <>{region && <>{region}　</>}{date}</>}</small>
                    </span>
                    <strong><Heart size={15} fill="currentColor" aria-hidden/><span>{score.toFixed(1)}</span></strong>
                </Button>
            }}
        </VirtualList>
    </>
}
