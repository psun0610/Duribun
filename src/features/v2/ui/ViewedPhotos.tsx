import { useElasticEdges } from '@/components/ui/useElasticEdges'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { carouselPhotos } from './utils/carouselPhotos.utils'
import s from './Memory.module.scss'

export function ViewedPhotos<T extends {id:string;path:string}>({photos,index,children,track,onIndex}:{
    photos:readonly T[]
    index:number
    children:(photo:T,position:number)=>ReactNode
    track:React.RefObject<HTMLDivElement|null>
    onIndex:(index:number)=>void
}) {
    const [seen,setSeen]=useState(()=>carouselPhotos(photos,index,new Set(),true))
    const slides=carouselPhotos(photos,index,seen,true)
    if (slides!==seen) setSeen(slides)
    const position=useRef(index)
    const order=photos.map(photo=>photo.id).join(',')
    useLayoutEffect(()=>{position.current=index},[index])
    useLayoutEffect(()=>{
        const rail=track.current
        if (!rail) return
        let width=0
        const align=()=>{
            if (!rail.clientWidth || width===rail.clientWidth) return
            width=rail.clientWidth
            rail.scrollTo({left:width*position.current,behavior:'instant'})
        }
        align()
        const observer=new ResizeObserver(align)
        observer.observe(rail)
        return ()=>observer.disconnect()
    },[order,track])
    useElasticEdges(track)
    const drag=useRef<{id:number;x:number;left:number}|null>(null)
    return <div className={s.viewerTrack} ref={track}
        onPointerDown={e=>{
            if (e.pointerType!=='mouse' || e.button!==0 || photos.length<2) return
            const rail=e.currentTarget
            rail.setPointerCapture(e.pointerId)
            drag.current={id:e.pointerId,x:e.clientX,left:rail.scrollLeft}
            rail.dataset.dragging=''
        }}
        onPointerMove={e=>{
            const start=drag.current
            if (start?.id===e.pointerId) e.currentTarget.scrollLeft=start.left+start.x-e.clientX
        }}
        onLostPointerCapture={e=>{
            if (drag.current?.id!==e.pointerId) return
            drag.current=null
            const rail=e.currentTarget
            delete rail.dataset.dragging
            if(rail.clientWidth) rail.scrollTo({left:Math.round(rail.scrollLeft/rail.clientWidth)*rail.clientWidth})
        }}
        onScroll={e=>{
            const rail=e.currentTarget
            if(!rail.clientWidth) return
            const next=Math.max(0,Math.min(photos.length-1,Math.round(rail.scrollLeft/rail.clientWidth)))
            if (next!==index) onIndex(next)
        }}>
        {photos.map((photo,i)=><div key={photo.id} data-viewed-photo="" aria-hidden={i!==index}>
            {slides.has(photo.id) && children(photo,i)}
        </div>)}
    </div>
}
