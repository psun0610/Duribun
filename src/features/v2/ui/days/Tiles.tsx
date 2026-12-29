import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui'
import { photoUrl } from '../../types'
import { PlacePhoto } from '../PlaceCard'
import { PlaceSkeleton, Skeleton } from '../Skeleton'
import { SkeletonImage } from '../SkeletonImage'
import { dayInKorea, formatDay } from '../utils/journal.utils'
import { placeName, labelPending, visitDate } from '../utils/places.utils'
import type { Session } from '../types/ui.types'
import { dayLabel, regionLabel } from './utils/day.utils'
import { DayQuote } from './DayQuote'
import { DayScene } from './DayScene'
import type { DayCardProps, DayPhoto } from './types/day.types'
import s from './Diary.module.scss'

export function PhotoImage({session,item,full=false}:{session:Session;item:DayPhoto;full?:boolean}) {
    const [failed,setFailed]=useState('')
    if (failed===item.path) return <span className={s.missing}>사진 없음</span>
    const size=full?800:220
    return <SkeletonImage alt="" unoptimized width={size} height={size} draggable={false}
        src={(session.api.photo ?? photoUrl)(item.path,!full)} onError={()=>setFailed(item.path)}/>
}

export function Collage({day,session}:DayCardProps) {
    const photos=day.photos
    if (!photos.length) return <span className={s.illustration}>
        {day.items.slice(0,3).map(place=><span key={place.id}>
            <PlacePhoto place={place} session={session}/>
        </span>)}
    </span>
    return <span className={s.collage} data-count={Math.min(photos.length,3)}>
        {photos.slice(0,3).map((item,index)=><span key={item.id}>
            <PhotoImage session={session} item={item}/>
            {index===2 && photos.length>3 && <b>+{photos.length-3}</b>}
        </span>)}
    </span>
}

export function DateCard({day,session,show}:DayCardProps & {show:()=>void}) {
    const note=day.note
    return <Button variant="custom" className={s.dateCard} onClick={show}>
        <span className={s.head}>
            <b>{dayLabel(day.date)}</b>
            <small>{regionLabel(day.items)} {day.size}곳 <ChevronRight size={15}/></small>
        </span>
        {day.photos.length ? <Collage day={day} session={session}/> : <DayScene day={day} session={session}/>}
        {note?.title && <b>{note.title}</b>}
        <span className={s.names}>{day.items.map((place,index)=><span key={place.id}
            ref={session.api.demand?.watch(place)}>
            {index>0?', ':''}{labelPending(place)?<PlaceSkeleton field="name"/>:placeName(place)}
        </span>)}</span>
        {note?.line && <span className={s.brief}><DayQuote>{note.line}</DayQuote></span>}
    </Button>
}

export function PhotoTile({item,session,show,number}:{item:DayPhoto;session:Session;show:()=>void;number:number}) {
    const {visit:place}=item
    const loading=labelPending(place)
    return <Button variant="custom" className={s.photoTile} ref={session.api.demand?.watch(place)}
        aria-label={loading?'사진 '+number:[placeName(place),formatDay(place.date),'사진 '+number].join(' ')}
        onClick={show}>
        <span>{loading?<Skeleton variant="image"/>:<PhotoImage item={item} session={session}/>}</span>
        <b>{loading?<PlaceSkeleton field="name"/>:placeName(place)}</b>
        <time dateTime={place.date ?? undefined}>{loading?<PlaceSkeleton field="meta"/>:visitDate(place.date,dayInKorea())}</time>
    </Button>
}
