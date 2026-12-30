import { ChevronRight } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui'
import { photoUrl } from '../../types'
import { PlacePhoto } from '../PlaceCard'
import { Skeleton } from '../Skeleton'
import { SkeletonImage } from '../SkeletonImage'
import { dayInKorea, formatDay } from '../utils/journal.utils'
import { placeName, visitDate } from '../utils/places.utils'
import type { Session } from '../types/ui.types'
import { dayLabel, regionLabel } from './utils/day.utils'
import { DayQuote } from './DayQuote'
import { DayScene } from './DayScene'
import type { DayCardProps, DayPhoto, GalleryItem } from './types/day.types'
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

export function DateCard({day,session,show,loadingNote,resolving}:DayCardProps & {resolving?:boolean;show:()=>void;loadingNote?:boolean}) {
    const note=day.note
    return <Button variant="custom" className={s.dateCard} onClick={show}>
        <span className={s.head}>
            <b>{dayLabel(day.date)}</b>
            <small>{regionLabel(day.items)} {day.size}곳 <ChevronRight size={15}/></small>
        </span>
        {day.photos.length ? <Collage day={day} session={session}/> : <DayScene resolving={resolving} items={day.items} session={session}/>}
        <span className={s.caption}>
            {note?.title && <b>{note.title}</b>}
            <span className={s.names}>{day.items.map((place,index)=><span key={place.id}>
                {index>0?', ':''}{placeName(place)}
            </span>)}</span>
        </span>
        {loadingNote && !note && day.date && <Skeleton variant="action" label="하루 한 줄 불러오는 중"/>}
        {note?.line && <span className={s.brief}><DayQuote>{note.line}</DayQuote></span>}
    </Button>
}

export function PhotoTile({item,session,show,number}:{item:GalleryItem;session:Session;show:()=>void;number:number}) {
    const {visit:place}=item
    return <Button variant="custom" className={s.photoTile}
        aria-label={[placeName(place),formatDay(place.date),item.path?'사진 '+number:'장소 상세'].join(' ')}
        onClick={show}>
        <span><PlacePhoto place={{...place,thumbnail:item.path}} session={session}/></span>
        <b>{placeName(place)}</b>
        <time dateTime={place.date ?? undefined}>{visitDate(place.date,dayInKorea())}</time>
    </Button>
}
