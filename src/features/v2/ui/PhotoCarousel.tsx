import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Photo } from '../types'
import { CoverAction } from './CoverAction'
import type { Session } from './types/ui.types'
import { Gallery } from './Gallery'
import { SkeletonImage } from './SkeletonImage'
import s from './Memory.module.scss'

interface Props {
    photos:Photo[]
    name:string
    placeId:string
    version:number
    thumbnail:string|null
    session:Session
    locked:boolean
    url:(path:string)=>string
}

export const PhotoCarousel = ({photos:visible,name,url,placeId,version,thumbnail,session,locked}:Props) => {
    // Match the list when opening. Keep the current slide in place during selection.
    const [initial]=useState(()=>visible.find(photo=>photo.path===thumbnail)?.id ?? visible.at(-1)?.id)
    const first=visible.find(photo=>photo.id===initial)
    const photos=first ? [first,...visible.filter(photo=>photo!==first)] : visible
    const action=(photo:Photo)=><CoverAction key={photo.id} photo={photo} placeId={placeId}
        selected={photo.path===thumbnail} version={version} session={session} locked={locked}/>
    const track=useRef<HTMLSpanElement>(null)
    const [current,setCurrent]=useState(0)
    const [expanded,expand]=useState(false)
    const count=photos.length
    const index=Math.min(current,count-1)
    const select=(position:number,instant=false)=>{
        const rail=track.current
        if (!rail) return
        const next=Math.max(0,Math.min(position,count-1))
        rail.scrollTo({left:next*rail.clientWidth,behavior:instant?'instant':'auto'})
        if (instant) setCurrent(next)
    }
    return <>
        <div className={s.hero} role="group" aria-label="장소 사진" aria-roledescription="캐러셀"
            onKeyDown={e=>{
                if (count<2 || !['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) return
                e.preventDefault()
                select(e.key==='Home'?0:e.key==='End'?count-1:index+(e.key==='ArrowRight'?1:-1))
            }}>
            <button type="button" className={s.cover} onClick={event=>{
                event.currentTarget.focus({preventScroll:true})
                expand(true)
            }}
                aria-label={'사진 크게 보기 '+count+'장'}>
                <span className={s.track} ref={track} tabIndex={-1}
                    onScroll={event=>{
                        const rail=event.currentTarget
                        if (rail.clientWidth) setCurrent(Math.max(0,Math.min(count-1,Math.round(rail.scrollLeft/rail.clientWidth))))
                    }}>
                    {photos.map((photo,i)=><span key={photo.id} aria-hidden={index!==i}>
                        <SkeletonImage src={url(photo.path)} fill unoptimized draggable={false}
                            alt={name+' 장소 사진 '+(i+1)}/>
                    </span>)}
                </span>
            </button>
            {count>1&&<>
                {action(photos[index])}
                <span className={s.counter} aria-live="polite" aria-atomic="true">{index+1}/{count}</span>
                <button type="button" className={s.previous} aria-label="이전 장소 사진"
                    aria-disabled={index===0} onClick={()=>select(index-1)}><ChevronLeft aria-hidden/></button>
                <button type="button" className={s.next} aria-label="다음 장소 사진"
                    aria-disabled={index===count-1} onClick={()=>select(index+1)}><ChevronRight aria-hidden/></button>
            </>}
        </div>
        {expanded&&<Gallery photos={photos} initial={index} url={url} close={()=>expand(false)} coverAction={action}
            onChange={position=>select(position,true)}/>}
    </>
}
