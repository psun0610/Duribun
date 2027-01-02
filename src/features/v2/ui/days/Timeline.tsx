import type { ReactNode } from 'react'
import { Button } from '@/components/ui'
import s from './Details.module.scss'

type TimelineProps<T> = {
    items: readonly T[]
    heading: ReactNode
    time?: (item:T)=>string | null | undefined
    onSelect?: (item:T)=>void
    children: (item:T,index:number)=>ReactNode
}

export function Timeline<T extends {id:string}>({items,heading,time,onSelect,children}:TimelineProps<T>) {
    if (!items.length) return null
    return <section className={s.timeline}>
        {heading}
        {items.map((item,index)=>{
            const value=time?.(item)
            const content=<>
                {value && <time dateTime={value}>{value}</time>}
                <span className={s.dot} aria-hidden/>
                {children(item,index)}
            </>
            return onSelect
                ? <Button key={item.id} variant="custom" className={s.stop} onClick={()=>onSelect(item)}>{content}</Button>
                : <article key={item.id} className={s.stop}>{content}</article>
        })}
    </section>
}
