import { EmptyState } from '@/components/ui/EmptyState'
import { RatingDisplay } from '@/components/ui/RatingDisplay'
import { PairScore } from './PairScore'
import { Button } from '@/components/ui/Button'
import { Trophy } from 'lucide-react'

import { PlacePhoto } from './PlaceCard'
import { VirtualList } from './VirtualList'
import type { RankingListProps } from './types/ranking.types'
import { RANKING_COPY as copy } from './const/ranking.const'
import { placeName, placeRegion, visitDate } from './utils/places.utils'
import push from './Push.module.scss'
import styles from './Ranking.module.scss'

export const RankingList = ({ paired, rows, session, detail, today, period, scoreLabel, reset }: RankingListProps) => {
    return <>
        {!rows.length && <EmptyState variant="compact" className={styles.empty}
                description={period === 'all' ? copy.empty : copy.emptyPeriod}
                action={period !== 'all' && <Button variant="neutral" onClick={reset}>{copy.reset}</Button>}/>}
        <VirtualList ordered items={rows} className={styles.list} estimate={113}>
            {({ place, rank, score }, index) => {
                const isTied = rows[index - 1]?.rank === rank || rows[index + 1]?.rank === rank
                const isWinner = rank === 1 && !isTied
                const isUnread = session.push?.fresh.reviews.has(place.id)
                const rankLabel = (isTied ? copy.shared + ' ' : '') + rank + '위'
                const date = visitDate(place.date, today)
                const region = placeRegion(place)
                const label = [rankLabel, placeName(place), region, date, scoreLabel + ' ' + score.toFixed(1) + '점',
                    isUnread && copy.unread].filter(Boolean).join(', ')
                return <Button variant="neutral" className={isWinner ? styles.winner : styles.row}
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
                        <b>{placeName(place)}</b>
                        <small>{<>{region && <>{region}　</>}{date}</>}</small>
                    </span>
                    <strong>{paired ? <PairScore score={score} compact/> : <RatingDisplay score={score} size={15} filled wrapScore/>}</strong>
                </Button>
            }}
        </VirtualList>
    </>
}
