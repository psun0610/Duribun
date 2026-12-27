import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, Heart, Info, Trophy } from 'lucide-react'

import { ListState } from './Collection'
import { Modal } from './Modal'
import { PlacePhoto } from './PlaceCard'
import { RankingPeriodMenu } from './RankingPeriodMenu'
import { Skeleton } from './Skeleton'
import type { RankingBy, RankingPeriod, RankingProps } from './types/ranking.types'
import { categories, categoryKeys } from './const/journal.const'
import { RANKING_BY, RANKING_COPY as copy, RANKING_PERIODS } from './const/ranking.const'
import { visitDate } from './utils/places.utils'
import { rankPlaces } from './utils/ranking.utils'
import { useRankingDay } from './hooks/useRankingDay'
import common from './Journal.module.scss'
import push from './Push.module.scss'
import styles from './Ranking.module.scss'

export const Ranking = ({ session, data, initialCategory, detail }: RankingProps) => {
    const [category, setCategory] = useState(initialCategory)
    const [period, setPeriod] = useState<RankingPeriod>('all')
    const [by, setBy] = useState<RankingBy>('average')
    const [isInfoOpen, setInfoOpen] = useState(false)
    const title = useRef<HTMLHeadingElement>(null)
    const today = useRankingDay()
    const { places, result } = data
    const rows = useMemo(() => rankPlaces(places, category, period, by, today), [places, category, period, by, today])
    const scoreLabel = RANKING_BY.find(([key]) => key === by)?.[2]

    useLayoutEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
    useLayoutEffect(() => { window.scrollTo(0, 0) }, [category, period, by])

    return <section className={styles.page} aria-labelledby="ranking-title">
        <div className={styles.sticky} data-ranking-controls>
            <header>
                <button onClick={() => history.back()} aria-label={copy.back}><ChevronLeft size={21}/></button>
                <h1 id="ranking-title" ref={title} tabIndex={-1}>{copy.title}</h1>
                <button onClick={() => setInfoOpen(true)} aria-label={copy.by}><Info size={21}/></button>
            </header>
            <div className={styles.categories} role="group" aria-label={copy.category}>
                {categoryKeys.map(key => <button key={key} aria-pressed={category === key}
                    onClick={() => setCategory(key)}>{categories[key]}</button>)}
            </div>
            <div className={styles.filters}>
                <div className={styles.people} role="group" aria-label={copy.by}>
                    {RANKING_BY.map(([key, label]) => <button key={key} aria-pressed={by === key}
                        onClick={() => setBy(key)}>{label}</button>)}
                </div>
                <RankingPeriodMenu value={period} onChange={setPeriod}/>
            </div>
        </div>
        <ListState session={session} data={data}/>
        {!result && <Skeleton variant="list"/>}
        {result?.ok && <>
            <span className={common.sr} aria-live="polite">
                {categories[category]} {RANKING_PERIODS[period]} {scoreLabel} {rows.length}곳
            </span>
            {!rows.length && <div className={styles.empty}>
                <p>{period === 'all' ? copy.empty : copy.emptyPeriod}</p>
                {period !== 'all' && <button onClick={() => setPeriod('all')}>{copy.reset}</button>}
            </div>}
            <ol className={styles.list}>
                {rows.map(({ place, rank, score }, index) => {
                    const isTied = rows[index - 1]?.rank === rank || rows[index + 1]?.rank === rank
                    const isWinner = rank === 1 && !isTied
                    const isUnread = session.push?.fresh.reviews.has(place.id)
                    const rankLabel = (isTied ? copy.shared + ' ' : '') + rank + '위'
                    const date = visitDate(place.date, today)
                    const label = [rankLabel, place.name, place.region, date, scoreLabel + ' ' + score.toFixed(1) + '점',
                        isUnread && copy.unread].filter(Boolean).join(', ')
                    return <li key={place.id} value={rank}>
                        <button className={isWinner ? styles.winner : styles.row}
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
                                <b>{place.name}</b>
                                <small>{place.region && <>{place.region}　</>}{date}</small>
                            </span>
                            <strong><Heart size={15} fill="currentColor" aria-hidden/><span>{score.toFixed(1)}</span></strong>
                        </button>
                    </li>
                })}
            </ol>
        </>}
        {isInfoOpen && <Modal title={copy.by} close={() => setInfoOpen(false)}><p>{copy.rules}</p></Modal>}
    </section>
}
