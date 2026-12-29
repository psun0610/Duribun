import { Button } from '@/components/ui/Button'
import { ArrowLeftRight, ChevronLeft, ChevronRight, Images } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { PhotoOrderEditor } from './PhotoOrderEditor'
import { CapturedOn } from './CapturedOn'
import type { Photo } from '../types'
import { CoverAction } from './CoverAction'
import type { Session } from './types/ui.types'
import { Gallery } from './Gallery'
import { Skeleton } from './Skeleton'
import { SkeletonImage } from './SkeletonImage'
import { carouselPhotos } from './utils/carouselPhotos.utils'
import s from './Memory.module.scss'

interface Props {
    manage?:()=>void
    photos:Photo[]
    name:string
    placeId:string
    version:number
    thumbnail:string|null
    session:Session
    locked:boolean
    url:(path:string,thumb?:boolean)=>string
}

export const PhotoCarousel = ({photos:visible,name,url,placeId,version,thumbnail,session,locked,manage}:Props) => {
    // Match the list when opening. Keep the current slide in place during selection.
    const lead=visible.find(photo=>photo.path===thumbnail) ?? visible.at(-1)!
    const ordered=[lead,...visible.filter(p=>p!==lead)]
    const ids=ordered.map(p=>p.id)
    const key=ids.join(',')
    const [prior,setPrior]=useState({key,lead:lead.id,ids})
    // A cover click does not shuffle the open carousel. A saved order does.
    const same=ids.length===prior.ids.length && ids.every(id=>prior.ids.includes(id))
    const keep=prior.key===key || (lead.id!==prior.lead && same && !!lead.cover)
    if(prior.key!==key) setPrior({key,lead:lead.id,ids:keep?prior.ids:ids})
    const photos=keep ? prior.ids.map(id=>visible.find(p=>p.id===id)!) : ordered
    const action=(photo:Photo)=><CoverAction key={photo.id} photo={photo} placeId={placeId}
        selected={photo.path===thumbnail} version={version} session={session} locked={locked}/>
    const track=useRef<HTMLSpanElement>(null)
    const [current,setCurrent]=useState(lead.id)
    const [edit,setEdit]=useState(false)
    const [managing,setManaging]=useState(false)
    const [expanded,expand]=useState(false)
    const count=photos.length
    const index=Math.max(0,photos.findIndex(photo=>photo.id===current))
    const [requested,setRequested]=useState(()=>carouselPhotos(photos,index,new Set()))
    const slides=carouselPhotos(photos,index,requested)
    if (slides!==requested) setRequested(slides)
    const signature=photos.map(photo=>photo.id).join(',')
    const thumbs=useRef<HTMLDivElement>(null)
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
    return <>
        <div className={s.hero} role="group" aria-label="장소 사진" aria-roledescription="캐러셀" data-managing={managing || undefined}
            onKeyDown={e=>{
                if (count<2 || !['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return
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
                                alt={name+' 장소 사진 '+(i+1)}/>
                            : <Skeleton variant="image"/>}
                    </span>)}
                </span>
            </Button>
            <CapturedOn date={photos[index].capturedOn}/>
            {manage && <Button variant="custom" type="button" className={s.manage}
                aria-expanded={count>1?managing:undefined} onClick={count>1?()=>setManaging(value=>!value):manage} disabled={locked}>
                <span>{managing && count>1?'관리 닫기':'사진 관리'}</span>
            </Button>}
            {count>1&&<>
                {manage && managing && action(photos[index])}
                {manage && managing && (count>2 || !lead.cover) && <Button variant="neutral" type="button" aria-label="사진 순서 변경" className={s.sortPhotos}
                    disabled={locked} onClick={()=>setEdit(true)}><ArrowLeftRight size={16} aria-hidden/>순서</Button>}
                <span className={s.counter} aria-live="polite" aria-atomic="true">{index+1}/{count}</span>
                <Button variant="neutral" type="button" className={s.previous} aria-label="이전 장소 사진"
                    aria-disabled={index===0} onClick={()=>select(index-1)}><ChevronLeft aria-hidden/></Button>
                <Button variant="neutral" type="button" className={s.next} aria-label="다음 장소 사진"
                    aria-disabled={index===count-1} onClick={()=>select(index+1)}><ChevronRight aria-hidden/></Button>
            </>}
        </div>
        {count>1 && <div ref={thumbs} className={s.thumbs} role="group" aria-label="사진 선택">
            {photos.map((photo,i)=><Button key={photo.id} aria-pressed={index===i} aria-label={(i+1)+'번째 사진'} variant="custom"
                onClick={()=>select(i,true)}>
                <SkeletonImage src={url(photo.path,true)} width={48} height={48} unoptimized alt=""/>
            </Button>)}
        </div>}
        {manage && managing && count>1 && <Button variant="neutral" type="button" onClick={manage} disabled={locked}>
            <Images size={16} aria-hidden/>사진 추가 및 공개 설정
        </Button>}
        {edit && count>1 && <PhotoOrderEditor photos={ordered} locked={locked} session={session} selected={photos[index].id}
            placeId={placeId} version={version} url={url} close={()=>setEdit(false)}/>}
        {expanded&&<Gallery photos={photos} initial={index} url={url} close={()=>expand(false)} coverAction={action}
            onChange={position=>select(position,true)}/>}
    </>
}
