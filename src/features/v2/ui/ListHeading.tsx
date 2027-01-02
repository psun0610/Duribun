import type { ReactNode } from 'react'
import { Skeleton } from './Skeleton'
import orderUI from './FootprintSort.module.scss'
import s from './ListHeading.module.scss'

type ListHeadingProps = {
    title:string
    total?:number
    pending?:boolean
    accessory?:ReactNode
    children:ReactNode
}

export function ListHeading({title,total,pending,accessory,children}:ListHeadingProps){
    return <header className={orderUI.heading+' '+s.heading}>
        <div className={s.identity}>
            <h2 className={s.countTitle}>{title}<small aria-live="polite" aria-busy={!!pending}>
                {pending?<Skeleton variant="action" label={title+' 수 불러오는 중'}/>:total}
            </small></h2>
            {accessory}
        </div>
        <div className={s.tools}>{children}</div>
    </header>
}
