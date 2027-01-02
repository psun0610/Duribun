import heading from './ListHeading.module.scss'
import { Timeline } from './days/Timeline'
import memory from './Memory.module.scss'
import type { ReactNode } from 'react'
import { Skeleton } from '@/components/ui/Skeleton'
import v from './Visits.module.scss'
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

export function DetailLoading({address,media,caption,mine,photos=0,hasAverage,recentPhotos=0}:{
    address?:ReactNode;hasAverage?:boolean;recentPhotos?:number;media?:ReactNode;caption?:string;mine?:boolean;photos?:number;
}) {
    return <div className={v.place+' '+s.pending} role="status" data-skeleton="recordBody" aria-label="장소 기록 불러오는 중">
        <div className={v.visitMeta+' '+s.meta}>
            {address ?? <Skeleton className={s.address}/>}
        </div>
        <PhotoCarouselLoading media={media} photos={photos}/>
        {caption && <h3 className={v.caption}>{caption}</h3>}
        <section className={v.history}>
            {hasAverage!==false && <div className={v.stats}>{[0,1,2].map(key=>
                <div key={key}><Skeleton className={s.statLabel}/><b><Skeleton className={s.statValue}/></b></div>)}</div>}
            <Timeline items={[{id:'recent'}]} heading={<header className={s.summary}><h3 className={heading.countTitle}>방문 기록<small><Skeleton className={s.count}/></small></h3><Skeleton className={s.compare}/></header>}>
                {()=><div className={v.entry}>
                    <Skeleton className={s.day}/>
                    {recentPhotos>0&&<div className={v.visitPhotos}>{Array.from({length:Math.min(3,recentPhotos)},(_,i)=><Skeleton key={i} className={s.visitTile}/>)}</div>}
                    {mine===false ? <Skeleton className={s.prompt}/> : <><Skeleton className={s.line}/><Skeleton className={s.line}/></>}
                </div>}
            </Timeline>
        </section>
    </div>
}
