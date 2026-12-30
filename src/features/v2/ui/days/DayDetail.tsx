import { RatingDisplay } from '@/components/ui/RatingDisplay'
import { Skeleton } from '../Skeleton'
import { useState } from 'react'
import { ChevronRight, Images, Pencil, Plus } from 'lucide-react'

import { Button } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { photoUrl, type Place } from '../../types'
import { categories } from '../const/journal.const'
import { ViewedPhotos } from '../ViewedPhotos'
import { Gallery } from '../Gallery'
import { PlacePhoto } from '../PlaceCard'
import { placeName } from '../utils/places.utils'
import { DayEdit } from './DayEdit'
import { DayQuote } from './DayQuote'
import { DayScene } from './DayScene'
import { PhotoImage } from './Tiles'
import type { DayCardProps, DayDetailProps } from './types/day.types'
import { dayLabel, dayReference, regionLabel } from './utils/day.utils'
import s from './Details.module.scss'

function DayRoll({day,session}:DayCardProps) {
    const [selected,select]=useState<string>()
    const [zoom,show]=useState(false)
    const index=Math.max(0,day.photos.findIndex(p=>p.id===selected))
    const current=day.photos[index]
    if (!current) return <div className={s.roll}><div className={s.preview}><DayScene items={day.items} session={session}/></div></div>
    return <div className={s.roll}>
        <Button variant="custom" className={s.preview} aria-label="하루 사진 크게 보기" onClick={()=>show(true)}>
            <ViewedPhotos photos={day.photos} current={current}>
                {item=><PhotoImage session={session} item={item} full/>}
            </ViewedPhotos>
            <span className={s.count}><Images size={14}/>{index+1} / {day.photos.length}</span>
        </Button>
        {day.photos.length>1 && <div className={s.strip}>
            {day.photos.map((photo,n)=><Button key={photo.id} variant="custom" aria-label={'하루 사진 '+(n+1)}
                aria-pressed={n===index} onClick={()=>select(photo.id)}>
                <PhotoImage item={photo} session={session}/>
            </Button>)}
        </div>}
        {zoom && <Gallery photos={day.photos} initial={index} close={()=>show(false)}
            onChange={n=>select(day.photos[n]?.id)} url={path=>(session.api.photo??photoUrl)(path)}/>}
    </div>
}

function Timeline({items,session,detail,day}:Pick<DayDetailProps,'session'|'detail'|'day'> & {items:Place[]}) {
    if (!items.length) return null
    const timed=!!items[0].visitTime
    return <section className={s.timeline}>
        <div className={s.row}>
            <h3>{!day.date?'방문 기록':timed?dayReference(day.date)+'의 발자국':'이날 함께 간 곳'}</h3>
            {day.date && <small>{timed ? day.note?.order.length ? '직접 정한 순서' : '시간순' : '시간 미상'}</small>}
        </div>
        {items.map(place=><Button key={place.id} variant="custom" className={s.stop} onClick={()=>detail({id:place.id})}>
            {timed && <time dateTime={place.visitTime ?? undefined}>{place.visitTime}</time>}
            <span className={s.dot} aria-hidden/>
            <span className={s.tile}><PlacePhoto place={place} session={session}/></span>
            <span className={s.copy}>
                <b>{placeName(place)}</b>
                <small>{categories[place.category]}{place.photos?.length ? ' 사진 '+place.photos.length+'장' : ''}</small>
            </span>
            {place.myRated && place.partnerRated && place.average!=null && <strong className={s.dayScore} aria-label={`둘의 평균 ${place.average.toFixed(1)}점`}><RatingDisplay score={place.average} size={14} icon="star" filled/></strong>}
            <ChevronRight size={16}/>
        </Button>)}
    </section>
}

export function DayDetail({startEditing,day,session,detail,close,addOnDate,dayNotes,reload}:DayDetailProps) {
    const [editing,setEditing]=useState(!!startEditing)
    const editable=!!day.date && !dayNotes.failed && !dayNotes.loading
    const edit=()=>setEditing(true)
    return <>
        <BottomSheet pagePath={`/app/journal/day/${day.date}`} title={dayLabel(day.date)} className={s.detail} close={close}>
            <div className={s.row}>
                <div>
                    <h3>{day.note?.title || (day.date ? regionLabel(day.items) || '함께한 하루' : '날짜를 모르는 기록')}</h3>
                    <small>{day.items.length}곳 방문　사진 {day.photos.length}장</small>
                </div>
                {editable && <Button variant="ghost" className={s.link} onClick={edit}><Pencil size={15}/>꾸미기</Button>}
            </div>
            <DayRoll session={session} day={day}/>
            {dayNotes.loading && !day.note && day.date && <Skeleton variant="action" label="하루 한 줄 불러오는 중"/>}
            {day.note?.line ?
                <Button variant="custom" disabled={!editable} aria-label={dayReference(day.date)+'의 한 줄 수정'} className={s.quote} onClick={edit}>
                    <DayQuote>{day.note.line}</DayQuote>
                </Button>
                : editable && <Button variant="ghost" className={s.write} onClick={edit}>
                    <Pencil size={16}/>{dayReference(day.date)}의 한 줄 남기기
                </Button>}
            <Timeline day={day} items={day.items.filter(p=>p.visitTime)} session={session} detail={detail}/>
            <Timeline day={day} items={day.items.filter(p=>!p.visitTime)} session={session} detail={detail}/>
            {day.date && <Button variant="secondary" className={s.add} onClick={()=>addOnDate(day.date)}>
                <Plus size={18}/>이 날짜에 장소 추가
            </Button>}
        </BottomSheet>
        {editing && <DayEdit day={day} dayNotes={dayNotes} session={session} reload={reload} close={()=>setEditing(false)}/>}
    </>
}
