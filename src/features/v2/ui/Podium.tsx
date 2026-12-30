import { RatingDisplay } from '@/components/ui/RatingDisplay'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button } from '@/components/ui/Button'
import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'

import { PlacePhoto } from './PlaceCard'
import type { PodiumProps } from './types/podium.types'
import { categories, categoryKeys } from './const/journal.const'
import { placeName } from './utils/places.utils'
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
        <SegmentedControl variant="neutral" className={styles.tabs} ariaLabel="랭킹 카테고리"
            value={category} onChange={select} onOptionKeyDown={handleTabKey}
            options={categoryKeys.map(value=>({value,label:<span>{categories[value]}</span>}))}/>
        <div className={styles.window} {...handlers}>
            <div className={styles.track} style={{transform:'translate3d(calc('+(-100*index)+'% + var(--drag, 0px)),0,0)'}}>
                {panels.map((rows,i) => <div className={styles.panel} key={categoryKeys[i]} inert={index !== i}>
                    {!rows.length && <p>이 분류에는 둘 다 후기를 남긴 곳이 없어요.</p>}
                    {rows.map(({place,rank,tied,extra,score}) => {
                        const label = (tied ? '공동 ' : '')+rank+'위'
                        const name = placeName(place)+(extra ? ' 외 '+extra+'곳' : '')
                        return <Button variant="neutral" key={place.id} className={styles.card}
                            aria-label={[label,name,'둘의 평균 '+score.toFixed(1)+'점',extra ? '전체 보기' : ''].filter(Boolean).join(', ')}
                            onClick={() => extra ? open() : detail({id:place.id})}>
                            <span className={styles.photo}>
                                <PlacePhoto session={session} place={place} priority={i===index && rank===1}/>
                                <b data-tied={tied}>{tied ? label : rank}</b>
                            </span>
                            <span className={styles.name}><b>{placeName(place)}</b>
                                {extra > 0 && <span>외 {extra}곳</span>}</span>
                            <strong><RatingDisplay score={score} size={13} filled/></strong>
                        </Button>
                    })}
                </div>)}
            </div>
        </div>
        <span aria-live="polite" className={common.sr}>{categories[category]} 순위</span>
    </section>
}
