import { PullRefresh } from './PullRefresh'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button } from '@/components/ui/Button'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ChevronLeft, Info } from 'lucide-react'

import { ListState } from './Collection'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { RankingList } from './RankingList'
import { RankingPeriodMenu } from './RankingPeriodMenu'
import { Skeleton } from './Skeleton'
import type { RankingBy, RankingPeriod, RankingProps } from './types/ranking.types'
import { categories, categoryKeys } from './const/journal.const'
import { rankingOptions, RANKING_COPY as copy, RANKING_PERIODS } from './const/ranking.const'
import { rankPlaces } from './utils/ranking.utils'
import { useCategorySwipe } from './hooks/useCategorySwipe'
import { useRankingDay } from './hooks/useRankingDay'
import common from './Journal.module.scss'
import styles from './Ranking.module.scss'

export const Ranking = ({ session, data, initialCategory, detail }: RankingProps) => {
    const [category, setCategory] = useState(initialCategory)
    const [period, setPeriod] = useState<RankingPeriod>('all')
    const [by, setBy] = useState<RankingBy>('average')
    const [isInfoOpen, setInfoOpen] = useState(false)
    const title = useRef<HTMLHeadingElement>(null)
    const today = useRankingDay()
    const { places, result } = data
    const page = useRef<HTMLElement>(null)
    const { index, handlers, handleTabKey } = useCategorySwipe(category, setCategory, page)
    const panels = useMemo(() => categoryKeys.map(key => rankPlaces(places, key, period, by, today)),
        [places, period, by, today])
    const partner = session.state.partner?.displayName?.trim() || '상대'
    const options = rankingOptions(partner)
    const scoreLabel = options.find(([key]) => key === by)?.[2]

    useEffect(()=>{
        if(result?.ok && !document.hidden)session.push?.screens.expose('ranking',panels[index].map(r=>r.place.id),3)
    },[result,session.push,panels,index])
    useLayoutEffect(() => { title.current?.focus({ preventScroll: true }) }, [])
    useLayoutEffect(() => { window.scrollTo(0, 0) }, [category, period, by])

    return <section data-refresh-page className={styles.page} aria-labelledby="ranking-title" ref={page}
        style={{ '--rank-index': index } as CSSProperties}>
        <div className={styles.sticky} data-ranking-controls>
            <PullRefresh route blocked={session.busy} pending={data.pending}/>
            <header>
                <Button size="icon" variant="neutral" onClick={() => history.back()} aria-label={copy.back}><ChevronLeft size={21}/></Button>
                <h1 id="ranking-title" ref={title} tabIndex={-1}>{copy.title}</h1>
                <Button size="icon" variant="neutral" onClick={() => setInfoOpen(true)} aria-label={copy.by}><Info size={21}/></Button>
            </header>
            <SegmentedControl variant="neutral" className={styles.categories} ariaLabel={copy.category} {...handlers}
                value={category} onChange={setCategory} onOptionKeyDown={handleTabKey}
                options={categoryKeys.map(value=>({value,label:categories[value]}))}>
                <span className={styles.indicator} aria-hidden/>
            </SegmentedControl>
            <div className={styles.filters}>
                <SegmentedControl variant="neutral" className={styles.people} ariaLabel={copy.by} value={by}
                    onChange={setBy} options={options.map(([value,label])=>({value,ariaLabel:label,
                        label:value==='partner'?<><bdi>{partner}</bdi> 순위</>:label}))}/>
                <RankingPeriodMenu value={period} onChange={setPeriod}/>
            </div>
        </div>
        <ListState session={session} data={data}/>
        {!result && <Skeleton variant="rankingList"/>}
        {result?.ok && <>
            <span className={common.sr} aria-live="polite">
                {categories[category]} {RANKING_PERIODS[period]} {scoreLabel} {panels[index].length}곳
            </span>
            <div className={styles.window} {...handlers}>
                <div className={styles.track}>
                    {panels.map((rows, i) => <div className={styles.panel} key={categoryKeys[i]}
                        inert={index !== i} aria-hidden={index !== i}>
                        <RankingList paired={by==='average'} rows={rows} session={session} detail={detail} today={today}
                            scoreLabel={scoreLabel} period={period} reset={() => setPeriod('all')}/>
                    </div>)}
                </div>
            </div>
        </>}
        {isInfoOpen && <BottomSheet title={copy.by} close={() => setInfoOpen(false)}><p>{copy.rules}</p></BottomSheet>}
    </section>
}
