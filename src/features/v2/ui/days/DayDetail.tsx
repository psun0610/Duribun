import { PairScore } from '../PairScore'
import { Skeleton } from '../Skeleton'
import { useState } from 'react'
import { ChevronRight, ImagePlus, Images, Pencil, Plus } from 'lucide-react'

import { Button, MenuList, MenuItem, MoreButton } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Place } from '../../types'
import { categories } from '../const/journal.const'
import { PhotoCarousel, PhotoPlaceholder } from '../PhotoCarousel'
import { PlacePhotoSettings } from '../PlacePhotoSettings'
import { PendingBody } from '../PageLoading'
import { useQuery } from '../hooks/useJournal'
import { PlacePhoto } from '../PlaceCard'
import { placeName } from '../utils/places.utils'
import { DayEdit } from './DayEdit'
import { DayQuote } from './DayQuote'
import type { DayCardProps, DayDetailProps, DayPhoto } from './types/day.types'
import { dayReference, dayTitle } from './utils/day.utils'
import { DayMeta, DayHeadingLoading } from './DayMeta'
import v from '../Visits.module.scss'
import s from './Details.module.scss'

function DayPhotoEditor({id,session,close}:Pick<DayDetailProps,'session'|'close'> & {id:string}) {
    const {result}=useQuery(session,'detail',{id})
    const place=result?.ok && result.place?.id===id ? result.place : undefined
    if (place?.kind==='visited') return <PlacePhotoSettings place={place} session={session} close={close}/>
    return <BottomSheet pagePath={`/app/journal/place/${id}/photos`} title="장소 사진" back close={close}>
        {result ? <p role="alert">장소 사진을 불러오지 못했어요. 닫고 다시 시도해 주세요.</p>
            : <PendingBody variant="photoSettings"/>}
    </BottomSheet>
}

function DayPhotos({day,session,add}:DayCardProps & {add?:()=>void}) {
    const [selected,select]=useState<string>()
    const active=day.photos.find(photo=>photo.id===selected) ?? day.photos[0]
    return active ? <DayCarousel day={day} session={session} active={active} select={select} add={add}/>
        : <PhotoPlaceholder items={day.items} session={session} locked={session.busy} add={add}/>
}

// The list includes visible photos but omits their sharing consent. Resolve only the current visit.
function DayCarousel({day,session,active,select,add}:DayCardProps & {
    active:DayPhoto;select:(id:string)=>void;add?:()=>void
}) {
    const {result,pending}=useQuery(session,'detail',{id:active.visit.id})
    const place=result?.ok && result.place?.id===active.visit.id ? result.place : undefined
    return <PhotoCarousel day={day} session={session} place={place} onSelect={select}
        locked={session.busy||pending} add={add}/>
}

function Timeline({items,session,detail,day}:Pick<DayDetailProps,'session'|'detail'|'day'> & {items:Place[]}) {
    if (!items.length) return null
    const timed=!!items[0].visitTime
    return <section className={s.timeline}>
        <div className={s.row}>
            <h3>{!day.date?'방문 기록':timed?dayReference(day.date)+'의 발자국':'이날 함께 간 곳'}</h3>
            {day.date && timed && <small>{day.note?.order.length ? '직접 정한 순서' : '시간순'}</small>}
        </div>
        {items.map(place=><Button key={place.id} variant="custom" className={s.stop} onClick={()=>detail({id:place.id})}>
            {timed && <time dateTime={place.visitTime ?? undefined}>{place.visitTime}</time>}
            <span className={s.dot} aria-hidden/>
            <span className={s.tile}><PlacePhoto place={place} session={session}/></span>
            <span className={s.copy}>
                <b>{placeName(place)}</b>
                <small>{categories[place.category]}{place.photos?.length ? ' 사진 '+place.photos.length+'장' : ''}</small>
            </span>
            {place.myRated && place.partnerRated && place.average!=null && <strong className={s.dayScore} aria-label={`둘의 평균 ${place.average.toFixed(1)}점`}><PairScore score={place.average} compact/></strong>}
            <ChevronRight size={16}/>
        </Button>)}
    </section>
}

export function DayDetail({startEditing,day,session,detail,close,addOnDate,dayNotes,reload}:DayDetailProps) {
    const [panel,setPanel]=useState<'menu'|'edit'|'add'|'manage'|undefined>(startEditing?'edit':undefined)
    const [editor,setEditor]=useState<string>()
    const editable=!!day.date && !dayNotes.failed && !dayNotes.loading
    const edit=()=>setPanel('edit')
    const dismiss=()=>setPanel(undefined)
    const eligible=day.items.filter(place=>(place.photos??[]).filter(p=>p.mine).length<10)
    const openPhotos=(place:Place)=>{
        dismiss()
        setEditor(place.id)
    }
    const photos=(mode:'add'|'manage')=>day.items.length===1 ? openPhotos(day.items[0]) : setPanel(mode)
    return <>
        <BottomSheet pagePath={`/app/journal/day/${day.date}`} title="데이트 상세" heading={dayNotes.loading && !day.note && day.date ? <DayHeadingLoading/> : dayTitle(day)}
            className={s.detail+' '+v.detail} close={close}
            headerAction={<MoreButton variant="ghost" aria-label="데이트 관리" aria-haspopup="dialog"
                aria-expanded={panel==='menu'} onClick={()=>setPanel('menu')}/>}>
            <div className={v.place}>
                <DayMeta date={day.date} count={day.size}/>
                <DayPhotos session={session} day={day} add={eligible.length?()=>photos('add'):undefined}/>
            </div>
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
        </BottomSheet>
        {panel==='menu' && <BottomSheet title="데이트 관리" placement="bottom" close={dismiss}>
            <MenuList>
                {day.date && <MenuItem icon={<Pencil aria-hidden/>} label="하루 꾸미기" disabled={!editable} onClick={edit}/>}
                <MenuItem icon={<Images aria-hidden/>} label="사진 관리" disabled={session.busy} onClick={()=>photos('manage')}/>
                {day.date && <MenuItem icon={<Plus aria-hidden/>} label="이 날짜에 장소 추가"
                    onClick={()=>{dismiss();addOnDate(day.date)}}/>}
            </MenuList>
        </BottomSheet>}
        {(panel==='add'||panel==='manage') && <BottomSheet title={panel==='add'?'사진을 추가할 장소':'사진 관리'}
            placement="bottom" close={dismiss}>
            <MenuList>
                {day.items.map(place=><MenuItem key={place.id} icon={panel==='add'?<ImagePlus aria-hidden/>:<Images aria-hidden/>}
                    label={placeName(place)} disabled={session.busy || (panel==='add' && !eligible.includes(place))}
                    onClick={()=>openPhotos(place)}>
                    {panel==='manage' ? <small>{place.photos?.length??0}장</small> : !eligible.includes(place) && <small>10장</small>}
                </MenuItem>)}
            </MenuList>
        </BottomSheet>}
        {editor && <DayPhotoEditor id={editor} session={session} close={()=>setEditor(undefined)}/>}
        {panel==='edit' && <DayEdit day={day} dayNotes={dayNotes} session={session} reload={reload} close={dismiss}/>}
    </>
}
