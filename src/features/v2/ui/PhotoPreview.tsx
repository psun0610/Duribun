import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, LockKeyhole, UsersRound, Trash2 } from 'lucide-react'
import { useModalDismiss } from '@/components/ui/BottomSheet/useModalDismiss'
import { SkeletonImage } from './SkeletonImage'
import { setVisibility, visibilityLabel, type PhotoDraft } from './utils/photoVisibility.utils'
import { PhotoStrip, OrderButtons } from './PhotoStrip'
import { movePhoto } from './utils/photoOrder'
import s from './PhotoPreview.module.scss'
import motion from '@/components/ui/BottomSheet/BottomSheet.module.scss'

interface Props {
    initial:number
    photos:PhotoDraft[]
    manage?:boolean
    remove?:(item:PhotoDraft)=>Promise<string|undefined>
    editing:boolean
    initialCover?:string
    reopen?:boolean
    notice:string
    close:()=>void
    confirm:(items:PhotoDraft[],cover?:string)=>Promise<{saved:number; error?:string}>
}

export const PhotoPreview = ({initial,photos,editing,notice,close,confirm,reopen,manage,remove}:Props) => {
    const [items,setItems] = useState(photos)
    const [index,setIndex] = useState(initial)
    const [error,setError] = useState(notice)
    const [saving,setSaving] = useState(false)
    const [done,setDone] = useState(false)
    const [removed,setRemoved] = useState<{item:PhotoDraft;index:number}>()
    const inFlight = useRef(false)
    const track = useRef<HTMLDivElement>(null)
    const jump = useRef<number|null>(initial)
    const {ref,dismiss,handle} = useModalDismiss(close,saving)
    const current = items[index]
    const multiple = items.length>1
    useLayoutEffect(()=>{
        if(done) dismiss()
    },[done,dismiss])
    const move = (position:number) => {
        const node = track.current
        if (!node || position<0 || position>=items.length || saving) return
        const smooth = Math.abs(position-index)===1 && !matchMedia('(prefers-reduced-motion: reduce)').matches
        node.scrollTo({left:position*node.clientWidth,behavior:smooth?'smooth':'instant'})
    }
    useLayoutEffect(()=>{
        const node = track.current
        if (!node || jump.current===null) return
        node.scrollLeft=node.clientWidth*jump.current
        jump.current=null
    },[items])
    const reorder=(from:number,to:number)=>{
        if((editing&&!manage)||saving) return
        const next=movePhoto(items,from,to)
        if(next===items) return
        const position=next.findIndex(photo=>photo.id===current.id)
        jump.current=position
        setIndex(position)
        setItems(next)
    }

    const clearFeedback = () => { setRemoved(undefined) }
    const handleExclude = () => {
        if (!multiple || saving) return
        clearFeedback()
        setRemoved({item:current,index})
        const position = Math.min(index,items.length-2)
        jump.current=position
        setIndex(position)
        setItems(items.filter(item=>item.id!==current.id))
    }
    const handleRestore = () => {
        if (!removed) return
        const next = items.slice()
        next.splice(removed.index,0,removed.item)
        jump.current=removed.index
        setIndex(removed.index)
        setItems(next)
        setRemoved(undefined)
    }
    const handleSubmit = async () => {
        if (inFlight.current) return
        inFlight.current=true
        setSaving(true)
        clearFeedback()
        setError('')
        const result=await confirm(items).catch(()=>({saved:0,error:"저장하지 못했어요. 다시 시도해 주세요."}))
        if (!result.error) {
            setDone(true)
            setSaving(false)
            return
        }
        setItems(items.slice(result.saved))
        setError(result.saved ? result.saved+'장을 추가했어요. '+result.error : result.error)
        jump.current=0
        setIndex(0)
        inFlight.current=false
        setSaving(false)
    }

    return <dialog ref={ref} className={s.dialog+' '+motion.dialog} aria-label={editing?'사진 공개 범위 수정':'사진 미리보기'}
        onCancel={event=>{event.preventDefault();event.stopPropagation();dismiss()}}
        onKeyDown={event=>{
            if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
                event.preventDefault()
                move(index+(event.key==='ArrowLeft'?-1:1))
            }
        }}>
        <div className={s.layout}>
            <span className={motion.handle} aria-hidden {...handle}/>
            <div className={s.top}>
                <Button variant="neutral" type="button" disabled={saving} onClick={dismiss}>취소</Button>
                <h2 tabIndex={-1} aria-live="polite" aria-atomic="true">{index+1} <span>/ {items.length}</span></h2>
                {remove && current.mine && <Button variant="neutral" type="button" disabled={saving} aria-label="사진 삭제" onClick={async()=>{
                    if(inFlight.current || !window.confirm('이 사진을 삭제할까요?'))return
                    inFlight.current=true
                    setSaving(true)
                    const failure=await remove(current).catch(()=>'사진을 삭제하지 못했어요.')
                    if(failure)setError(failure)
                    else setDone(true)
                    inFlight.current=false
                    setSaving(false)
                }}><Trash2 size={21}/></Button>}
                {!editing && multiple && <Button variant="neutral" type="button" disabled={saving} aria-label="현재 사진 제외" onClick={handleExclude}><Trash2 size={21}/></Button>}
            </div>
            <div className={s.stage}>
                <div className={s.track} ref={track} aria-label="선택한 사진" role="group"
                    onScroll={event=>{
                        const node=event.currentTarget
                        if(node.clientWidth) setIndex(Math.max(0,Math.min(items.length-1,Math.round(node.scrollLeft/node.clientWidth))))
                    }}>
                    {items.map((item,i)=><div key={item.id} aria-hidden={i!==index}>
                        <SkeletonImage src={item.src} showSkeleton={false} fill sizes="100vw" unoptimized alt={'선택한 사진 '+(i+1)} draggable={false}/>
                    </div>)}
                </div>
                {index>0 && <Button variant="neutral" type="button" disabled={saving} aria-label="이전 사진" onClick={()=>move(index-1)}><ChevronLeft/></Button>}
                {index<items.length-1 && <Button variant="neutral" type="button" disabled={saving} aria-label="다음 사진" onClick={()=>move(index+1)}><ChevronRight/></Button>}
                {(!editing || manage) && multiple && <div className={s.cover}>
                    <strong>사진 순서</strong>
                    {multiple && <OrderButtons index={index} count={items.length} move={reorder} disabled={saving}/>}
                </div>}
            </div>
            <div className={s.tools}>
                {multiple && <PhotoStrip items={items} index={index} select={move} move={editing&&!manage?undefined:reorder}
                    cover={editing&&!manage?undefined:items[0]?.id} disabled={saving}/>}
                {current.mine===false ? <p className={s.ownerNotice}>상대가 올린 사진은 상대만 공개 범위를 바꿀 수 있어요.</p> : <>
                <div className={s.caption}>
                    <strong>후기를 공유할 때</strong>
                    {removed && <Button variant="neutral" type="button" disabled={saving} onClick={handleRestore}>사진 제외 취소</Button>}
                </div>
                <div className={s.options} role="group" aria-label="현재 사진 공개 범위">
                    {[false,true].map(included=>{
                        const active=current.included===included
                        const Icon=included?UsersRound:LockKeyhole
                        return <Button variant="neutral" type="button" key={String(included)} disabled={saving}
                            aria-pressed={active} onClick={()=>setItems(setVisibility(items,current.id,included))}>
                            <Icon size={18} strokeWidth={2}/>{visibilityLabel(included)}
                            {active && <Check size={16} strokeWidth={2.7}/>}
                        </Button>
                    })}
                </div>
                </>}
                {error && <p role="alert">{error}</p>}
                <BottomCTA className={s.submit}>
                    <Button variant="primary" size="lg" type="button" disabled={saving} aria-busy={saving} onClick={handleSubmit}>
                        {manage?'목록에 적용':editing || reopen?'수정 완료':items.length+'장 추가'}
                    </Button>
                </BottomCTA>
            </div>
        </div>
    </dialog>
}
