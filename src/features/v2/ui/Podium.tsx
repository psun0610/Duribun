import { useMemo } from 'react'
import { ChevronRight, Heart } from 'lucide-react'

import { PlacePhoto } from './PlaceCard'
import type { PodiumProps } from './types/podium.types'
import { categories, categoryKeys } from './const/journal.const'
import { podium } from './utils/podium.utils'
import { usePodiumSwipe } from './hooks/usePodiumSwipe'
import styles from './Podium.module.scss'
import common from './Journal.module.scss'

export const Podium = ({session,data:{places},detail,category,select,open}:PodiumProps) => {
    const {index,handlers} = usePodiumSwipe({category,select})
    const panels = useMemo(() => categoryKeys.map(key => podium(places,key)),[places])
    return <section className={styles.shelf} aria-label="우리 랭킹">
        <button className={styles.heading} onClick={open}>
            <b>우리 랭킹</b><span>전체 보기<ChevronRight size={16} aria-hidden/></span>
        </button>
        <div className={styles.tabs} role="group" aria-label="랭킹 카테고리">
            {categoryKeys.map((key,i) => <button key={key} aria-pressed={category === key}
                onClick={() => select(key)} onKeyDown={e => {
                    const next = i + (e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0)
                    if (next === i || !categoryKeys[next]) return
                    e.preventDefault()
                    select(categoryKeys[next])
                    e.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus()
                }}><span>{categories[key]}</span></button>)}
        </div>
        <div className={styles.window} {...handlers}>
            <div className={styles.track} style={{transform:'translate3d(calc('+(-100*index)+'% + var(--drag, 0px)),0,0)'}}>
                {panels.map((rows,i) => <div className={styles.panel} key={categoryKeys[i]} inert={index !== i}>
                    {!rows.length && <p>아직 둘이 쓴 후기가 없어요.</p>}
                    {rows.map(({place,rank,tied,extra,score}) => {
                        const label = (tied ? '공동 ' : '')+rank+'위'
                        const name = place.name+(extra ? ' 외 '+extra+'곳' : '')
                        return <button key={place.id} className={styles.card}
                            aria-label={[label,name,'둘의 평균 '+score.toFixed(1)+'점',extra ? '전체 보기' : ''].filter(Boolean).join(', ')}
                            onClick={() => extra ? open() : detail({id:place.id})}>
                            <span className={styles.photo}>
                                <PlacePhoto session={session} place={place}/>
                                <b data-tied={tied}>{tied ? label : rank}</b>
                            </span>
                            <span className={styles.name}><b>{place.name}</b>{extra > 0 && <span>외 {extra}곳</span>}</span>
                            <strong><Heart aria-hidden size={13} fill="currentColor"/>{score.toFixed(1)}</strong>
                        </button>
                    })}
                </div>)}
            </div>
        </div>
        <span aria-live="polite" className={common.sr}>{categories[category]} 순위</span>
    </section>
}
