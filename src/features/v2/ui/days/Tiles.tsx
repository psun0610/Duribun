import { PairScore } from '../PairScore'
import { VenueBookmark } from '../pairMemory/VenueBookmark'
import marks from '../pairMemory/VenueBookmark.module.scss'
import { CalendarDays, MapPin } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui'
import { photoUrl } from '../../types'
import { PlacePhoto } from '../PlaceCard'
import { SkeletonImage } from '../SkeletonImage'
import { dayInKorea, formatDay } from '../utils/journal.utils'
import { placeName, visitDate } from '../utils/places.utils'
import type { Session } from '../types/ui.types'
import { dayLabel, dayPlaces, dayTitle } from './utils/day.utils'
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

export function DateCard({day,session,show,resolving}:DayCardProps & {resolving?:boolean;show:()=>void}) {
    return <Button variant="custom" className={s.dateCard} onClick={show}>
        {day.photos.length ? <Collage day={day} session={session}/> : <DayScene resolving={resolving} items={day.items} session={session}/>}
        <span className={s.caption}>
            <b>{dayTitle(day)}</b>
            <span className={s.meta}>
                <time dateTime={day.date || undefined}><CalendarDays aria-hidden/>{dayLabel(day.date,dayInKorea())}</time>
                <span><MapPin aria-hidden/><span data-day-places>{dayPlaces(day.items)}</span></span>
            </span>
        </span>
    </Button>
}

export function PhotoTile({item,session,show,number,score}:{score?:number;item:GalleryItem;session:Session;show:()=>void;number:number}) {
    const {visit:place}=item
    return <div className={marks.frame}><Button variant="custom" className={s.photoTile}
        aria-label={[placeName(place),formatDay(place.date),score==null?'':'둘의 평균 '+score.toFixed(1)+'점',item.path?'사진 '+number:'장소 상세'].join(' ')}
        onClick={show}>
        <span>
            <PlacePhoto place={{...place,thumbnail:item.path}} session={session}/>
            {score!=null && <span className={s.galleryScore}><PairScore compact score={score}/></span>}
        </span>
        <span className={s.galleryMeta}>
            <b>{placeName(place)}</b>
            <time dateTime={place.date ?? undefined}>{visitDate(place.date,dayInKorea())}</time>
        </span>
    </Button><VenueBookmark session={session} place={place} photo/></div>
}
