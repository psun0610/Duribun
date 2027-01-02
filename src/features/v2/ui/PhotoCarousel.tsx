import { useElasticEdges } from '@/components/ui/useElasticEdges'
import type { PhotoTarget } from './PlacePhotoSettings'
import { Button } from '@/components/ui/Button'
import { PhotoScopeButton } from './PhotoScopeButton'
import { ChevronLeft, ChevronRight, ImagePlus, Plus } from 'lucide-react'
import type { VenueAlbum } from './utils/venueAlbum'
import { type Ref, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import { CapturedOn } from './CapturedOn'
import { photoUrl, type Place } from '../types'
import type { Day } from './days/types/day.types'
import { PlaceScene } from './days/DayScene'
import { placeName } from './utils/places.utils'
import { Skeleton as Bone } from '@/components/ui/Skeleton'
import v from './Visits.module.scss'
import { coverFirst } from './utils/coverFirst'
import type { Session } from './types/ui.types'
import { Gallery } from './Gallery'
import { Skeleton } from './Skeleton'
import { SkeletonImage } from './SkeletonImage'
import { carouselPhotos } from './utils/carouselPhotos.utils'
import s from './Memory.module.scss'

export type AlbumHandle={open:(photoId:string)=>void}
interface Props {
    manage?:(target:PhotoTarget)=>void
    album?:VenueAlbum
    viewer?:Ref<AlbumHandle>
    add?:()=>void
    session:Session
    locked:boolean
}

export function PhotoPlaceholder({items,session,locked,add}:Props & {items:Place[]}) {
    return <div className={v.media}>
        <PlaceScene items={items} session={session}/>
        {add && <Button size="icon" variant="custom" className={v.manage} disabled={locked}
            onClick={add} aria-label="사진 추가"><ImagePlus size={19} aria-hidden/></Button>}
    </div>
}

type Source = {place:Place;day?:never;onSelect?:never} |
    {place?:Place;day:Day;onSelect:(id:string)=>void}

export const PhotoCarousel = ({place,day,onSelect,session,locked,add,album,viewer,manage}:Props & Source) => {
    const url=session.api.photo??photoUrl
    const visible=album?.photos ?? day?.photos ?? place!.photos!
    const thumbnail=day ? visible[0].path : place!.thumbnail
    const photos=album?.photos ?? coverFirst(visible,visible.find(p=>p.path===thumbnail)?.id)
    const lead=photos[0]
    const track=useRef<HTMLSpanElement>(null)
    const [current,setCurrent]=useState(lead.id)
    const [expanded,expand]=useState(false)
    const count=photos.length
    const canAdd=add && (day || (album ? album.timeline.visits.some(v=>(album.visits.get(v.id)??[]).filter(p=>p.mine).length<10) : (place?.photos??[]).filter(photo=>photo.mine).length<10))
    const [lastIndex,remember]=useState(0)
    const found=photos.findIndex(photo=>photo.id===current)
    const index=found<0 ? Math.min(lastIndex,count-1) : found
    if (found<0) setCurrent(photos[index].id)
    if (index!==lastIndex) remember(index)
    const slide=photos[index]
    const visit=day ? day.photos.find(photo=>photo.id===slide.id)?.visit : place
    const owner=album ? album.owners.get(slide.id) : place?.id===visit?.id ? place : undefined
    const authorized=owner?.photos?.find(photo=>photo.id===slide.id && photo.path===slide.path)
    const visited=visit?.kind==='visited'
    useLayoutEffect(()=>{onSelect?.(slide.id)},[onSelect,slide.id])
    const [requested,setRequested]=useState(()=>carouselPhotos(photos,index,new Set()))
    const slides=carouselPhotos(photos,index,requested)
    if (slides!==requested) setRequested(slides)
    const signature=photos.map(photo=>photo.id).join(',')
    const thumbs=useRef<HTMLDivElement>(null)
    useElasticEdges(track)
    const drag=useRef<{id:number;x:number;left:number}|null>(null)
    const dragged=useRef(false)
    useLayoutEffect(()=>{
        const strip=thumbs.current
        const selected=strip?.children[index]
        if (!strip || !selected) return
        const item=selected.getBoundingClientRect()
        const bounds=strip.getBoundingClientRect()
        if (item.left<bounds.left) strip.scrollLeft+=item.left-bounds.left
        else if (item.right>bounds.right) strip.scrollLeft+=item.right-bounds.right
    },[index,signature])
    const lastOrder=useRef(signature)
    useLayoutEffect(()=>{
        if(lastOrder.current===signature) return
        lastOrder.current=signature
        const rail=track.current
        if(rail) rail.scrollTo({left:index*rail.clientWidth,behavior:'instant'})
    },[signature,index])
    const select=(position:number,instant=false)=>{
        const rail=track.current
        if (!rail) return
        const next=Math.max(0,Math.min(position,count-1))
        // Start loading a keyboard jump's destination before smooth scrolling reaches it.
        if (!requested.has(photos[next].id)) setRequested(previous=>carouselPhotos(photos,next,previous))
        rail.scrollTo({left:next*rail.clientWidth,behavior:instant?'instant':'auto'})
        if (instant) setCurrent(photos[next].id)
    }
    useImperativeHandle(viewer,()=>({open(photoId:string){
        const pos=photos.findIndex(photo=>photo.id===photoId)
        if(pos<0)return
        select(pos,true)
        expand(true)
    }}))
    return <div className={v.media}>
        <div className={s.hero} role="group" aria-label={day?"하루 사진":"장소 사진"} aria-roledescription="캐러셀"
            onKeyDown={e=>{
                if (!e.currentTarget.contains(e.target as Node) || count<2 || !['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return
                e.preventDefault()
                select(e.key==='Home'?0:e.key==='End'?count-1:index+(e.key==='ArrowRight'?1:-1))
            }}>
            <Button variant="neutral" type="button" className={s.cover} onClick={event=>{
                event.currentTarget.focus({preventScroll:true})
                expand(true)
            }}
                aria-label={'사진 크게 보기 '+count+'장'}>
                <span className={s.track} ref={track} tabIndex={-1}
                    onScroll={event=>{
                        const rail=event.currentTarget
                        if (rail.clientWidth) setCurrent(photos[Math.max(0,Math.min(count-1,Math.round(rail.scrollLeft/rail.clientWidth)))].id)
                    }}>
                    {photos.map((photo,i)=><span key={photo.id} aria-hidden={index!==i}>
                        {slides.has(photo.id)
                            ? <SkeletonImage src={url(photo.path)} fill unoptimized draggable={false}
                                fallback={<span className={s.photoMissing}>사진 없음</span>}
                                alt={(day?'하루':placeName(place!)+' 장소')+' 사진 '+(i+1)}/>
                            : <Skeleton variant="image"/>}
                    </span>)}
                </span>
            </Button>
            <CapturedOn date={photos[index].capturedOn}/>
            {visited && (authorized && owner ? <PhotoScopeButton key={slide.id} photo={authorized} placeId={owner.id} version={owner.version}
                session={session} locked={locked}/> : locked ? <Bone className={s.scopeButton}/> : null)}
            {count>1&&<>
                <span className={s.counter} aria-live="polite" aria-atomic="true">{index+1}/{count}</span>
                <Button size="icon" variant="neutral" type="button" className={s.previous} aria-label="이전 장소 사진"
                    aria-disabled={index===0} onClick={()=>select(index-1)}><ChevronLeft aria-hidden/></Button>
                <Button size="icon" variant="neutral" type="button" className={s.next} aria-label="다음 장소 사진"
                    aria-disabled={index===count-1} onClick={()=>select(index+1)}><ChevronRight aria-hidden/></Button>
            </>}
        </div>
        {(count>1 || canAdd) && <div ref={thumbs} className={s.thumbs} role="group" aria-label="사진 선택"
            onPointerDown={event=>{
                if(!event.isPrimary) return
                dragged.current=false
                const row=event.currentTarget
                if(event.pointerType==='touch' || event.button!==0 || row.scrollWidth<=row.clientWidth) return
                drag.current={id:event.pointerId,x:event.clientX,left:row.scrollLeft}
            }}
            onPointerMove={event=>{
                const start=drag.current
                if(!start || start.id!==event.pointerId || !(event.buttons&1)) return
                const delta=event.clientX-start.x
                if(!dragged.current && Math.abs(delta)<5) return
                const row=event.currentTarget
                if(!dragged.current){
                    dragged.current=true
                    row.setPointerCapture(event.pointerId)
                    row.dataset.dragging='true'
                }
                row.scrollLeft=start.left-delta
            }}
            onPointerLeave={event=>{
                if(!dragged.current && drag.current?.id===event.pointerId) drag.current=null
            }}
            onPointerUp={()=>{drag.current=null}}
            onPointerCancel={()=>{drag.current=null}}
            onLostPointerCapture={event=>{
                drag.current=null
                delete event.currentTarget.dataset.dragging
            }}
            onClickCapture={event=>{
                if(!dragged.current || event.detail===0) return
                event.preventDefault()
                event.stopPropagation()
                dragged.current=false
            }}>
            {photos.map((photo,i)=><Button key={photo.id} aria-pressed={index===i} aria-label={(i+1)+'번째 사진'} variant="custom"
                onClick={()=>select(i,true)}>
                <SkeletonImage src={url(photo.path,true)} width={48} height={48} unoptimized draggable={false} alt=""/>
            </Button>)}
            {canAdd && <Button variant="custom" className={s.addTile} aria-label="사진 추가"
                disabled={locked} onClick={add}><Plus size={22} aria-hidden/></Button>}
        </div>}
        {expanded&&<Gallery photoOrigin={()=>track.current?.querySelector<HTMLImageElement>('[aria-hidden="false"] img')??null} photos={photos} initial={index} url={url} close={()=>expand(false)}
            actions={authorized && owner ? {session,placeId:owner.id,version:owner.version,thumbnail:owner.thumbnail,locked,visited,
                manage:visited && manage ? ()=>manage({id:owner.id,photoId:authorized.id}) : undefined,
                photo:authorized,multiple:(owner.photos?.length??0)>1,fromDay:!!day} : undefined}
            onChange={position=>select(position,true)}/>}
    </div>
}
