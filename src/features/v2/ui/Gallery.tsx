import { Button } from '@/components/ui/Button'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { ViewedPhotos } from './ViewedPhotos'
import { SkeletonImage } from './SkeletonImage'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { CapturedOn } from './CapturedOn'
import type { Photo } from '../types'
import loadingStyle from './Skeleton.module.scss'
import s from './Memory.module.scss'

export const Gallery = ({photos, initial, url, close, onChange, coverAction}: {
    photos:Photo[];initial:number;url:(path:string)=>string;close:()=>void;onChange?:(index:number)=>void
    coverAction?:(photo:Photo)=>ReactNode
}) => {
    const [id,setId] = useState(photos[initial]?.id)
    const index = Math.max(0,photos.findIndex(photo=>photo.id===id))
    const start = useRef<{x:number;y:number}|null>(null)
    const current = photos[index]
    if (!current) return null
    const move = (delta:number) => {
        const next=(index + delta + photos.length) % photos.length
        setId(photos[next].id)
        onChange?.(next)
    }
    return <BottomSheet title="사진 크게 보기" className={s.gallery} close={close}>
        <div className={`${s.viewer} ${loadingStyle.dark}`} tabIndex={0} role="group" aria-label="사진 보기"
            onKeyDown={e=>{
                if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
                    e.preventDefault()
                    move(e.key==='ArrowRight'?1:-1)
                }
            }}
            onTouchStart={e=>{const p=e.touches[0];start.current=e.touches.length===1?{x:p.clientX,y:p.clientY}:null}}
            onTouchEnd={e=>{
                const p=e.changedTouches[0]
                if(!start.current || !p) return
                const dx=p.clientX-start.current.x
                if(Math.abs(dx)>42 && Math.abs(dx)>Math.abs(p.clientY-start.current.y)) move(dx<0?1:-1)
                start.current=null
            }}>
            <ViewedPhotos photos={photos} current={current}>
                {item=><SkeletonImage src={url(item.path)} fill unoptimized alt={'방문 사진 '+(photos.indexOf(item)+1)} />}
            </ViewedPhotos>
            <span aria-live="polite">{index+1} / {photos.length}</span>
            <CapturedOn date={current.capturedOn}/>
            <Button variant="neutral" ref={node=>{if(node && !node.closest('dialog')?.open) queueMicrotask(()=>node.focus())}}
                aria-label="사진 닫기" onClick={event => {
                    event.currentTarget.closest('dialog')?.dispatchEvent(new Event('cancel', {cancelable:true}))
                }}><X/></Button>
            {photos.length>1 && <>
                <Button variant="neutral" aria-label="이전 사진" onClick={()=>move(-1)}><ChevronLeft/></Button>
                <Button variant="neutral" aria-label="다음 사진" onClick={()=>move(1)}><ChevronRight/></Button>
                {coverAction?.(current)}
            </>}
        </div>
    </BottomSheet>
}
