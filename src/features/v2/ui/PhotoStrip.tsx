import { Button } from '@/components/ui/Button'
import { ArrowLeft, ArrowRight, Check, LockKeyhole, UsersRound } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { usePhotoDrag } from './hooks/usePhotoDrag'
import { visibilityLabel } from './utils/photoVisibility.utils'
import { SkeletonImage } from './SkeletonImage'
import s from './PhotoPreview.module.scss'

type Move = (from:number,to:number)=>void
type Order = {index:number;count:number;first?:number;move:Move;disabled:boolean}

export const OrderButtons=({index,count,first=0,move,disabled}:Order)=><div className={s.arrows}>
    <Button variant="neutral" type="button" disabled={disabled||index<=first} aria-label="사진 왼쪽으로 이동"
        onClick={()=>move(index,index-1)}><ArrowLeft size={18}/></Button>
    <Button variant="neutral" type="button" disabled={disabled||index<first||index+1>=count} aria-label="사진 오른쪽으로 이동"
        onClick={()=>move(index,index+1)}><ArrowRight size={18}/></Button>
</div>

export const PhotoStrip=({items,index,select,move,first=0,cover,disabled,grid=false,open}:{
    grid?:boolean;open?:(index:number)=>void
    items:{id:string;src:string;thumb?:string;included?:boolean;mine?:boolean}[]
    index:number;select:(i:number)=>void;move?:Move;first?:number;cover?:string;disabled:boolean
})=>{
    const rail=useRef<HTMLDivElement>(null)
    const {bind,cancel,swallow}=usePhotoDrag(first,(from,to)=>move?.(from,to),disabled)
    useLayoutEffect(()=>{
        const node=rail.current
        const thumb=node?.children[index] as HTMLElement|undefined
        if (!grid && node && thumb) node.scrollLeft=thumb.offsetLeft-(node.clientWidth-thumb.offsetWidth)/2
    },[index,items.length,grid])
    return <div className={s.strip} data-grid={grid||undefined} ref={rail} role="group" aria-label="사진 목록"
        data-sortable={!!move||undefined} onContextMenu={e=>{if(move)e.preventDefault()}}
        onKeyDown={e=>{
            if(e.key==='Escape' && rail.current?.hasAttribute('data-dragging')){
                e.preventDefault();e.stopPropagation();cancel()
            }
        }}>
        {items.map((item,i)=>{
            const label=(item.id===cover?', 대표 사진':'')+(item.mine===false?', 상대 사진':item.included===undefined?'':', '+visibilityLabel(item.included))
            return <Button variant="neutral" type="button" key={item.id} aria-label={(i+1)+'번째 사진'+label}
                {...(move?bind(i):{})} data-fixed={i<first||undefined} aria-current={index===i?'true':undefined}
                disabled={disabled} onClick={e=>{if(!e.detail||!swallow.current) (open??select)(i)}}
                onKeyDown={e=>{
                    if(!move || !['ArrowRight','ArrowLeft'].includes(e.key)) return
                    e.preventDefault();e.stopPropagation()
                    const to=i+(e.key==='ArrowLeft'?-1:1)
                    if(i>=first&&to>=first&&to<items.length) {select(i);move(i,to)}
                }}>
                <SkeletonImage src={item.thumb??item.src} alt="" width={52} height={52} unoptimized draggable={false}/>
                {item.id===cover && <span className={s.chosen} aria-hidden>{grid?'대표':<Check size={12} strokeWidth={3}/>}</span>}
                {item.mine!==false && item.included!==undefined && <span data-shared={item.included}>
                    {item.included?<UsersRound size={12}/>:<LockKeyhole size={11}/>}</span>}
            </Button>
        })}
    </div>
}
