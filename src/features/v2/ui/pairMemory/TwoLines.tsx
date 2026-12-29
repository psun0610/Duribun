import { Button } from '@/components/ui/Button'
import { Bookmark, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Place, Review } from '../../types'
import type { Session } from '../types/ui.types'
import { PetArt } from '../pet/PetArt'
import { lookup } from './lookup'
import s from './Memory.module.scss'

function question(a:Review,b:Review) {
    const pairs=a.metrics.flatMap(({label,score})=>{
        const other=b.metrics.find(m=>m.label===label)
        return other?[{label,delta:Math.abs(other.score-score),score}]:[]
    })
    const best=pairs.sort((x,y)=>y.delta-x.delta || y.score-x.score)[0]
    if (!best) return null
    return best.delta ? best.label+' 점수가 '+best.delta+'점 달랐어요. 어떤 순간이 기억나요?'
        : '둘 다 '+best.label+'에 '+best.score+'점! 어떤 순간이 기억나요?'
}

export function TwoLines({session,place}:{session:Session;place:Place}) {
    const [progress,pull]=useState(0)
    const [moving,move]=useState(false)
    const [mark,setMark]=useState<boolean>()
    const [error,setError]=useState(false)
    const [busy,setBusy]=useState(false)
    const grab=useRef<{y:number;start:number;delta:number}|undefined>(undefined)
    const {coupleId:space,growth}=session.state
    const {myReview:a,partnerReview:b}=place
    const ready=!!(a && b && !a.incomplete && !b.incomplete && place.myRated && place.partnerRated)
    const open=progress===1
    useEffect(()=>{
        if (!ready || !space || !session.api.subscribe) return
        let current=true
        void lookup(space,'status',place.id).then(data=>{if (current)setMark(data?.folded)})
        return ()=>{current=false}
    },[ready,space,place.id,place.version,session.api])
    if (!a || !b || !ready || !growth?.partner || !space) return null
    const fold=async()=>{
        if (busy) return
        setBusy(true)
        const result=await lookup(space,mark?'unfold':'fold',place.id)
        setError(result?.folded===undefined)
        if (result) setMark(result.folded)
        else session.refresh()
        setBusy(false)
    }
    const text=question(a,b)
    const original=()=> {
        const node=document.getElementById('review-originals')
        node?.focus({preventScroll:true})
        node?.scrollIntoView({block:'start'})
    }
    return <section aria-label="그날의 두 줄" className={s.lines}>
        <div className={s.roll} aria-hidden={!open} style={{height:progress*168}} data-moving={moving}>
            <div><b>{session.state.self?.displayName}</b><span>{a.comment}</span></div>
            <div><b>{session.state.partner?.displayName}</b><span>{b.comment}</span>
                {open && <Button variant="neutral" type="button" aria-label="상대 문장 책갈피" aria-pressed={!!mark}
                    disabled={busy} onClick={fold}><Bookmark size={20} fill={mark?'currentColor':'none'}/></Button>}
            </div>
        </div>
        <Button variant="neutral" className={s.pull} type="button" aria-expanded={open} aria-label="그날의 두 줄"
            onPointerDown={e=>{
                if (!e.isPrimary || e.button!==0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                grab.current={y:e.clientY,start:progress,delta:0}
            }}
            onPointerMove={e=>{
                const g=grab.current
                if (!g || !e.isPrimary) return
                g.delta=e.clientY-g.y
                if (Math.abs(g.delta)>5) {
                    move(true)
                    pull(Math.min(1,Math.max(0,g.start+g.delta/168)))
                }
            }}
            onPointerUp={e=>{
                const g=grab.current
                if (!g || !e.isPrimary) return
                pull(Math.abs(g.delta)>5 ? Number(g.start+g.delta/168>.36) : 1-g.start)
                move(false)
                grab.current=undefined
            }}
            onPointerCancel={()=>{pull(grab.current?.start??0);grab.current=undefined;move(false)}}
            onClick={event=>{if(!event.detail)pull(open?0:1)}}>
            {[growth,growth.partner].map((pet,index)=><span aria-hidden key={index}
                style={{transform:'translateY('+(-6*progress)+'px) rotate('+((index?1:-1)*progress*10)+'deg)'}}>
                <PetArt species={pet.pet?.species??'hamster'} count={pet.xp} item={pet.item} motion={false}/>
            </span>)}
            {open?'접기':'그날의 두 줄'}<ChevronDown size={16}/>
        </Button>
        {open && text && <p>{text}</p>}
        {error && <p role="alert">책갈피를 바꾸지 못했어요. 다시 시도해 주세요.</p>}
        <Button variant="neutral" type="button" onClick={original}>둘의 후기 보기</Button>
    </section>
}
