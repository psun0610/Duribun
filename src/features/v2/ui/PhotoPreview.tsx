import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Image as Picture, LockKeyhole, UsersRound, Trash2 } from 'lucide-react'
import { useModalDismiss } from './hooks/useModalDismiss'
import { SkeletonImage } from './SkeletonImage'
import { setVisibility, visibilityLabel, type PhotoDraft } from './utils/photoVisibility.utils'
import s from './PhotoPreview.module.scss'
import motion from './Modal.module.scss'

interface Props {
    initial:number
    photos:PhotoDraft[]
    editing:boolean
    notice:string
    close:()=>void
    confirm:(items:PhotoDraft[],cover?:string)=>Promise<{saved:number; error?:string}>
}

export const PhotoPreview = ({initial,photos,editing,notice,close,confirm}:Props) => {
    const [items,setItems] = useState(photos)
    const [index,setIndex] = useState(initial)
    const [cover,setCover] = useState<string>()
    const [error,setError] = useState(notice)
    const [saving,setSaving] = useState(false)
    const [done,setDone] = useState(false)
    const [removed,setRemoved] = useState<{item:PhotoDraft;index:number}>()
    const inFlight = useRef(false)
    const track = useRef<HTMLDivElement>(null)
    const thumbs = useRef<HTMLDivElement>(null)
    const jump = useRef<number|null>(initial)
    const {ref,dismiss,handle} = useModalDismiss(close,saving)
    const current = items[index]
    const selected = cover===current.id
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
    useLayoutEffect(()=>{
        const node=thumbs.current
        const thumb=node?.children[index] as HTMLElement|undefined
        if (node && thumb) node.scrollLeft=thumb.offsetLeft-(node.clientWidth-thumb.offsetWidth)/2
    },[index,items.length])

    const clearFeedback = () => { setRemoved(undefined) }
    const handleExclude = () => {
        if (!multiple || saving) return
        if (selected) setCover(undefined)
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
        const result=await confirm(items,cover)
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
                <button type="button" disabled={saving} onClick={dismiss}>취소</button>
                <h2 tabIndex={-1} aria-live="polite" aria-atomic="true">{index+1} <span>/ {items.length}</span></h2>
                {!editing && multiple && <button type="button" disabled={saving} aria-label="현재 사진 제외" onClick={handleExclude}><Trash2 size={21}/></button>}
            </div>
            <div className={s.stage}>
                <div className={s.track} ref={track} aria-label="선택한 사진" role="group"
                    onScroll={event=>{
                        const node=event.currentTarget
                        if(node.clientWidth) setIndex(Math.max(0,Math.min(items.length-1,Math.round(node.scrollLeft/node.clientWidth))))
                    }}>
                    {items.map((item,i)=><div key={item.id} aria-hidden={i!==index}>
                        <SkeletonImage src={item.src} fill sizes="100vw" unoptimized alt={'선택한 사진 '+(i+1)} draggable={false}/>
                    </div>)}
                </div>
                {index>0 && <button type="button" disabled={saving} aria-label="이전 사진" onClick={()=>move(index-1)}><ChevronLeft/></button>}
                {index<items.length-1 && <button type="button" disabled={saving} aria-label="다음 사진" onClick={()=>move(index+1)}><ChevronRight/></button>}
                {!editing && <div className={s.cover}>
                    <button type="button" disabled={saving} aria-pressed={selected}
                        onClick={()=>setCover(selected?undefined:current.id)}>
                        <span>{selected?<Check size={16} aria-hidden/>:<Picture size={16} aria-hidden/>}
                            {selected?'대표 사진':'대표 사진으로 설정'}</span>
                    </button>
                </div>}
            </div>
            <div className={s.tools}>
                {multiple && <div className={s.strip} ref={thumbs} role="group" aria-label="사진 목록">
                    {items.map((item,i)=><button type="button" key={item.id} aria-label={(i+1)+'번째 사진'+', '+visibilityLabel(item.included)}
                        aria-current={index===i?'true':undefined} disabled={saving} onClick={()=>move(i)}>
                        <SkeletonImage src={item.thumb??item.src} alt="" width={52} height={52} unoptimized draggable={false}/>
                        {item.id===cover && <span className={s.chosen} aria-hidden><Check size={12} strokeWidth={3}/></span>}
                        <span data-shared={item.included}>{item.included?<UsersRound size={12} strokeWidth={2.5}/>:<LockKeyhole size={11} strokeWidth={2.4}/>}</span>
                    </button>)}
                </div>}
                <div className={s.caption}>
                    <strong>후기를 공유할 때</strong>
                    {removed && <button type="button" disabled={saving} onClick={handleRestore}>사진 제외 취소</button>}
                </div>
                <div className={s.options} role="group" aria-label="현재 사진 공개 범위">
                    {[false,true].map(included=>{
                        const active=current.included===included
                        const Icon=included?UsersRound:LockKeyhole
                        return <button type="button" key={String(included)} disabled={saving}
                            aria-pressed={active} onClick={()=>setItems(setVisibility(items,current.id,included))}>
                            <Icon size={18} strokeWidth={2}/>{visibilityLabel(included)}
                            {active && <Check size={16} strokeWidth={2.7}/>}
                        </button>
                    })}
                </div>
                {error && <p role="alert">{error}</p>}
                <button className={s.submit} type="button" disabled={saving} aria-busy={saving} onClick={handleSubmit}>
                    {saving ? <span aria-label="사진 처리 중" role="status"/> : editing?'수정 완료':items.length+'장 추가'}
                </button>
            </div>
        </div>
    </dialog>
}
