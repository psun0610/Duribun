import { Button } from '@/components/ui/Button'
import { useMemo } from 'react'
import { ChevronRight, Heart } from 'lucide-react'

import { PlacePhoto } from './PlaceCard'
import { PLACE_LOADING, PlaceSkeleton } from './Skeleton'
import type { PodiumProps } from './types/podium.types'
import { categories, categoryKeys } from './const/journal.const'
import { labelPending, placeName } from './utils/places.utils'
import { podium } from './utils/podium.utils'
import { useCategorySwipe } from './hooks/useCategorySwipe'
import styles from './Podium.module.scss'
import common from './Journal.module.scss'

export const Podium = ({session,data:{places},detail,category,select,open}:PodiumProps) => {
    const {index,handlers,handleTabKey} = useCategorySwipe(category,select)
    const panels = useMemo(() => categoryKeys.map(key => podium(places,key)),[places])
    return <section className={styles.shelf} aria-label="우리 랭킹">
        <Button variant="neutral" className={styles.heading} onClick={open}>
            <b>우리 랭킹</b><span>전체 보기<ChevronRight size={16} aria-hidden/></span>
        </Button>
        <div className={styles.tabs} role="group" aria-label="랭킹 카테고리">
            {categoryKeys.map((key,i) => <Button variant="neutral" key={key} aria-pressed={category === key}
                onClick={() => select(key)} onKeyDown={event => handleTabKey(event, i)}>
                <span>{categories[key]}</span>
            </Button>)}
        </div>
        <div className={styles.window} {...handlers}>
            <div className={styles.track} style={{transform:'translate3d(calc('+(-100*index)+'% + var(--drag, 0px)),0,0)'}}>
                {panels.map((rows,i) => <div className={styles.panel} key={categoryKeys[i]} inert={index !== i}>
                    {!rows.length && <p>이 분류에는 둘 다 후기를 남긴 곳이 없어요.</p>}
                    {rows.map(({place,rank,tied,extra,score}) => {
                        const label = (tied ? '공동 ' : '')+rank+'위'
                        const loading = labelPending(place)
                        const name = (loading ? PLACE_LOADING : placeName(place))+(extra ? ' 외 '+extra+'곳' : '')
                        return <Button variant="neutral" key={place.id} className={styles.card} ref={i===index ? session.api.demand?.watch(place) : undefined}
                            aria-busy={loading || undefined}
                            aria-label={[label,name,'둘의 평균 '+score.toFixed(1)+'점',extra ? '전체 보기' : ''].filter(Boolean).join(', ')}
                            onClick={() => extra ? open() : detail({id:place.id})}>
                            <span className={styles.photo}>
                                <PlacePhoto session={session} place={place} priority={i===index && rank===1}/>
                                <b data-tied={tied}>{tied ? label : rank}</b>
                            </span>
                            <span className={styles.name}><b>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</b>
                                {extra > 0 && <span>외 {extra}곳</span>}</span>
                            <strong><Heart aria-hidden size={13} fill="currentColor"/>{score.toFixed(1)}</strong>
                        </Button>
                    })}
                </div>)}
            </div>
        </div>
        <span aria-live="polite" className={common.sr}>{categories[category]} 순위</span>
    </section>
}
