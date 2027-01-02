import { Button } from '@/components/ui/Button'
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { type CSSProperties, useRef, useState } from 'react'
import { PhotoMenu, type PhotoActions } from './PhotoMenu'
import { ViewedPhotos } from './ViewedPhotos'
import { SkeletonImage } from './SkeletonImage'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { CapturedOn } from './CapturedOn'
import type { Photo } from '../types'
import s from './Memory.module.scss'

function ViewerPhoto({src,number,cover,active}:{src:string;number:number;cover?:string;active:boolean}) {
    const [ratio,setRatio]=useState<number>()
    return <>
        <SkeletonImage src={src} showSkeleton={false} draggable={false} fill unoptimized alt={'방문 사진 '+number}
            loading="eager" fetchPriority={active?'high':'low'} style={{opacity:ratio?1:0}}
            fallback={<span className={s.viewerError}>사진을 불러오지 못했어요.</span>}
            onLoad={({currentTarget:image})=>{
                if (image.naturalHeight) setRatio(image.naturalWidth/image.naturalHeight)
            }}/>
        {cover && ratio && <div className={s.photoBounds} style={{'--photo-ratio':ratio} as CSSProperties}>
            <small><Check size={15} aria-hidden/>{cover}</small>
        </div>}
    </>
}

export const Gallery = ({photoOrigin, photos, initial, url, close, onChange, actions:source}: {
    photoOrigin?:import('@/components/ui/motion').PhotoOrigin
    photos:Photo[];initial:number;url:(path:string)=>string;close:()=>void;onChange?:(index:number)=>void
    actions?:PhotoActions
}) => {
    const [id,setId] = useState(photos[initial]?.id)
    const found=photos.findIndex(photo=>photo.id===id)
    const index=found<0 ? Math.min(initial,photos.length-1) : found
    if (found<0 && photos[index]) setId(photos[index].id)
    const track=useRef<HTMLDivElement>(null)
    const current = photos[index]
    if (!current) return null
    const actions=source?.photo.id===current.id ? source : undefined
    const cover=actions && (actions.thumbnail===current.path || (!actions.thumbnail && current.cover))
        ? (actions.fromDay?'장소 대표 사진':'대표 사진') : undefined
    const move = (delta:number) => {
        const next=(index + delta + photos.length) % photos.length
        const rail=track.current
        if (rail) rail.scrollTo({left:next*rail.clientWidth,behavior:Math.abs(next-index)>1?'instant':'auto'})
    }
    return <BottomSheet photoOrigin={photoOrigin} title="사진 크게 보기" className={s.gallery} close={close}>
        <div className={s.viewer} tabIndex={0} role="group" aria-label="사진 보기"
            onKeyDown={e=>{
                if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
                    e.preventDefault()
                    move(e.key==='ArrowRight'?1:-1)
                }
            }}>
            <ViewedPhotos photos={photos} index={index} track={track} onIndex={next=>{
                setId(photos[next].id)
                onChange?.(next)
            }}>
                {(item,i)=><ViewerPhoto key={item.path} src={url(item.path)} number={i+1} active={item.id===current.id}
                    cover={item.id===current.id ? cover : undefined}/>}
            </ViewedPhotos>
            <span aria-live="polite">{index+1} / {photos.length}</span>
            <div className={s.photoInfo}>
                <CapturedOn date={current.capturedOn}/>
            </div>
            <Button size="icon" className={s.dismissPhoto} variant="neutral" ref={node=>{if(node && !node.closest('dialog')?.open) queueMicrotask(()=>node.focus())}}
                aria-label="사진 닫기" onClick={event => {
                    event.currentTarget.closest('dialog')?.dispatchEvent(new Event('cancel', {cancelable:true}))
                }}><X/></Button>
            {actions && <PhotoMenu key={current.id} actions={actions}/>}
            {photos.length>1 && <>
                <Button className={s.prevPhoto} size="icon" variant="neutral" aria-label="이전 사진" onClick={()=>move(-1)}><ChevronLeft/></Button>
                <Button className={s.nextPhoto} size="icon" variant="neutral" aria-label="다음 사진" onClick={()=>move(1)}><ChevronRight/></Button>
            </>}
        </div>
    </BottomSheet>
}
