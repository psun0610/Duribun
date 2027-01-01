import { BottomCTA } from '@/components/ui/BottomCTA'
import { Skeleton as Bone } from '@/components/ui/Skeleton'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, Heart } from 'lucide-react'
import { Button } from '@/components/ui'
import type { Place } from '../../types'
import type { Session, Sheet } from '../types/ui.types'
import { dayInKorea } from '../utils/journal.utils'
import { togetherDays } from '../guide/utils/pair.utils'
import { petName } from '../utils/petName'
import { GrowthGauge } from '../GrowthGauge'
import { Companion } from '../Companion'
import { PetArt } from '../pet/PetArt'
import { SkeletonImage } from '../SkeletonImage'
import { countAt, stats } from './summary'
import s from './Summary.module.scss'

export function Count({value}:{value:number}) {
    const el=useRef<HTMLSpanElement>(null)
    const last=useRef(0)
    useLayoutEffect(()=>{
        const target=el.current
        if(!target) return
        const initial=last.current
        const motion=matchMedia('(prefers-reduced-motion: reduce)')
        let frame=0, start=0
        const draw=(n:number)=>{last.current=n;target.textContent=n.toLocaleString('ko-KR')}
        const tick=(now:number)=>{
            if(!start) start=now
            if(motion.matches) return draw(value)
            const n=initial+countAt(now-start,value-initial)
            draw(n)
            if(n<value) frame=requestAnimationFrame(tick)
        }
        if(value<=initial || motion.matches) draw(value)
        else {draw(initial);frame=requestAnimationFrame(tick)}
        return ()=>cancelAnimationFrame(frame)
    },[value])
    return <span ref={el} aria-label={String(value)}>{value.toLocaleString('ko-KR')}</span>
}

interface PairProps {
    session:Session
    open:(sheet:Sheet)=>void
    care:()=>void
}
export function PairIntro({session,open,care}:PairProps){
    const {state}=session
    const name=petName(state)
    const partner=state.growth?.partner
    const started=state.pair?.startedOn
    return <section className={s.pair}>
        <Button variant="custom" className={s.names} onClick={()=>open('couple')} aria-haspopup="dialog" aria-label="커플 정보 보기">
            <strong><span>{state.self?.displayName}</span><Heart size={18} aria-label="하트"/><span>{state.partner?.displayName}</span></strong>
            {started && <span>함께한 지 <b>{togetherDays(started,dayInKorea()).toLocaleString('ko-KR')}일째</b></span>}
        </Button>
        <div className={s.actions}>
            <Button variant="custom" className={s.room} data-room-trigger aria-label={name+' 돌보기'}
                onClick={event=>{event.currentTarget.focus({preventScroll:true});care()}}>
                <span className={s.pets} data-home-pets aria-hidden>
                    <Companion state={state}/>
                    {partner && <PetArt species={partner.pet.species} item={partner.item} count={partner.xp} pose={partner.pose}/>}
                </span>
                <span><b>{name} 돌보기</b>{state.growth && <GrowthGauge compact xp={state.growth.xp}/>}</span>
            </Button>
        </div>
    </section>
}

export function FirstVisit({open,hasPicks,picks}:{open:(sheet:Sheet)=>void;hasPicks:boolean;picks:()=>void}){
    return <section className={s.first}>
        <SkeletonImage src="/duri/hello.webp" width={96} height={96} alt="" unoptimized/>
        <h1>우리의 첫 발자국</h1>
        <p>지난 데이트에서 기억에 남는 한 곳을 남겨 보세요.</p>
        <BottomCTA>
            {hasPicks && <Button variant="primary" onClick={picks}>픽한 곳에서 고르기</Button>}
            <Button variant={hasPicks?'neutral':'primary'} onClick={()=>open('visited')}>첫 발자국 남기기</Button>
            <Button variant="neutral" onClick={()=>open('candidate')}>가고 싶은 곳 담기</Button>
        </BottomCTA>
    </section>
}

function ReportIcon({calendar}:{calendar:boolean}){
    return <svg width="32" height="32" fill="none" viewBox="0 0 32 32" aria-hidden>
        {calendar ? <g transform="rotate(-10 16 16)" stroke="#995623" strokeWidth="1.5" strokeLinecap="round">
            <rect x="4" y="6" width="23" height="22" rx="5" fill="#fff9ed"/>
            <path d="M4 13V10Q4 6 9 6h13q5 0 5 4v3Z" fill="#ffca73"/>
            <path d="M10 3v6m11-6v6"/>
            <path d="M16 24C4 18 15 14 16 18C19 13 26 18 16 24Z" stroke="#c65168" fill="#ffa0ac"/>
        </g> : <g stroke="#a33c59" strokeWidth="1.6">
            <path d="M12 26C-7 14 7 3 13 12C20 3 30 15 12 26Z" fill="#ff829f"/>
            <path d="M20 24C7 13 15 7 21 14C29 6 36 16 20 24Z" fill="#ffa6b5"/>
            <path d="M15 3l1 4M5 4l3 3M23 3l-2 4" strokeLinecap="round"/>
        </g>}
    </svg>
}
export function HomeSummary({rows,open,loading=false}:{rows:Place[];open:(sheet:Sheet)=>void;loading?:boolean}){
    const {days,places,photos}=stats(rows)
    const counters=useRef<HTMLDListElement>(null)
    const [fontReady,setReady]=useState(false)
    const ready=fontReady && !loading
    useEffect(()=>{
        const counter=counters.current?.querySelector('b')
        if (!counter) return
        let mounted=true
        const show=()=>{ if (mounted) setReady(true) }
        // Start all three counters together, independent of other page fonts.
        const family=getComputedStyle(counter).fontFamily
        document.fonts.load('400 32px '+family,'0123456789,').then(show,show)
        return ()=>{mounted=false}
    },[])
    return <section className={s.summary} aria-label="기록 요약">
        <dl ref={counters} className={s.stats} data-loading={!ready || undefined} aria-busy={!ready}>
            {([['다녀온 곳',places,'곳'],['방문한 날',days,'일'],['사진',photos,'장']] as const).map(([label,num,suffix])=>
                <div key={label}><dt>{label}</dt><dd><b>{ready?<Count value={num}/>:0}</b>{suffix}{!ready && <Bone/>}</dd></div>)}
        </dl>
        <div className={s.links}>
            <Button variant="custom" disabled={loading} aria-haspopup="dialog" onClick={()=>open('monthly')}><ReportIcon calendar/>월간 리포트<ChevronRight size={16}/></Button>
            <Button variant="custom" disabled={loading} aria-haspopup="dialog" onClick={()=>open('taste')}><ReportIcon calendar={false}/>우리 취향<ChevronRight size={16}/></Button>
        </div>
    </section>
}
