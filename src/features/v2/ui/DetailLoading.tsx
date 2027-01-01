import { PairScore } from './PairScore'
import memory from './Memory.module.scss'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import v from './Visits.module.scss'
import r from './Reviews.module.scss'
import s from './DetailLoading.module.scss'

export function DetailHeading() {
    return <span className={v.title}><Skeleton className={s.title}/><Skeleton className={s.category}/></span>
}

export function PhotoCarouselLoading({media,photos=0}:{media?:ReactNode;photos?:number}) {
    return <div className={v.media}>
        {media ?? <Skeleton className={s.cover}/>}
        {photos ? <div className={memory.thumbs}>
            {Array.from({length:Math.min(4,photos+1)},(_,i)=><Skeleton key={i} className={s.thumb}/>)}
        </div> : <span className={v.manage}><Skeleton className={s.icon}/></span>}
    </div>
}

export function DetailLoading({address,average,date,media,caption,mine,partner,photos=0,common}:{
    address?:ReactNode;average?:number|null;date?:ReactNode;media?:ReactNode;caption?:string;mine?:boolean;partner?:boolean;photos?:number;common?:string[]
}) {
    return <div className={v.place+' '+s.pending} role="status" data-skeleton="recordBody" aria-label="장소 기록 불러오는 중">
        <div className={v.visitMeta+' '+s.meta}>
            {address ?? <Skeleton className={s.address}/>}
            {date ?? <Skeleton className={s.date}/>}
        </div>
        <PhotoCarouselLoading media={media} photos={photos}/>
        {caption && <h3 className={v.caption}>{caption}</h3>}
        <div className={r.reviews}>
            {mine!==false && <div className={r.overview}>
                <div className={s.summary} data-comparison>
                    {average!=null ? <strong>둘의 평균<PairScore score={average}/></strong> : partner!==false && <Skeleton className={s.rating}/>}
                    <Skeleton className={s.compare}/>
                </div>
                {!!common?.length && <small>공통 태그&ensp;{Array.from(new Set(common),tag=>'#'+tag).join(' ')}</small>}
            </div>}
            {[mine,partner].map((rated,i)=><div className={s.person} key={i}>
                <Skeleton className={s.avatar}/>
                <div className={s.summary}>
                    <Skeleton className={s.rating}/>
                    {!i && rated && <Skeleton className={s.pencil}/>}
                </div>
                {rated===false || (i===1 && mine===false)
                    ? <Skeleton className={s.prompt}/>
                    : <Skeleton className={s.text}/>}
            </div>)}
        </div>
        <Skeleton className={s.revisit}/>
    </div>
}
