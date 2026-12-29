'use client'

import { Button } from '@/components/ui/Button'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, PawPrint, Shirt, Sprout } from 'lucide-react'

import { GrowthActivity } from './GrowthActivity'
import { GrowthGauge } from './GrowthGauge'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PlayBall } from './PlayBall'
import { RoomIllustration } from './RoomIllustration'
import { Ball, Pendant } from './SnackTable'
import { TreatShelf } from './TreatShelf'
import { PetArt } from './pet/PetArt'
import { PetReaction } from './pet/PetReaction'
import type { CareRoomProps, CareStageProps, TrialSnackProps } from './types/careRoom.types'
import { stageFor, ornaments } from './pet/const/pet.const'
import { useRoomBall } from './hooks/useRoomBall'
import { useRoomCare } from './hooks/useRoomCare'
import { useSnackBridge } from './hooks/useSnackBridge'
import { useRoomWalk } from './hooks/useRoomWalk'
import { useWardrobeTouch } from './hooks/useWardrobeTouch'
import s from './CareRoom.module.scss'
import shelf from './TreatShelf.module.scss'

const CareStage = ({session,growth,care}:CareStageProps) => {
    const [overlay,setOverlay]=useState<'growth'|'history'|'special'>()
    const field=useRef<HTMLElement>(null)
    const touch=useWardrobeTouch(growth.reaction ?? 'heart')
    const {meal,notice,record,feed,showTrialSnack}=useRoomCare({session,growth,care})
    const hasBridge=useSnackBridge()
    const {self,coupleId,status,now}=session.state
    const selected=session.state.pair?.pet
    const name=selected?.accepted ? selected.name : '두리'
    const species=selected?.accepted ? selected.species : 'hamster'
    const stage=stageFor(growth.xp)
    const playing=touch.playing
    const blocked=!!meal || session.busy
    const sleeping=!!growth.asleep && !meal
    const walk=useRoomWalk(!!(sleeping || overlay || playing || blocked))
    const {pet,walking,mark}=walk
    const rally=useRoomBall(walk,care,record)
    const {active:game,toy}=rally
    const asleep=sleeping && !game
    const art={species,item:growth.item,count:growth.xp,pose:asleep?'none' as const:growth.pose}
    const wasPetted=care.day.events.some(event=>event.actor===care.actor && event.kind==='pet')
    useEffect(()=>{
        if (playing?.held && !wasPetted) void record('pet')
    },[playing?.held,wasPetted,record])

    const pause=()=>{
        touch.stop()
        walk.stop()
        rally.stop()
    }
    const light=()=>{
        if (blocked) return
        pause()
        void record(asleep?'wake':'sleep')
    }
    const play=()=>{
        if (game) return rally.stop()
        if (blocked) return
        touch.stop()
        rally.start()
    }
    const visit=async(x:number,y:number)=>{
        if (blocked || game) return
        touch.stop()
        if (asleep && !await record('wake')) return
        walk.go(x,y)
    }
    const open=(sheet:'growth'|'history'|'special')=>{
        pause()
        setOverlay(sheet)
    }

    const trial:TrialSnackProps|undefined=(hasBridge || overlay==='special') && self?.id && coupleId && status==='active' ? {
        selfId:self.id, coupleId, serverTime:now,
        isOpen:overlay==='special',
        open:()=>open('special'),
        onEarned:origin=>{
            setOverlay(undefined)
            showTrialSnack(origin)
        },
    } : undefined

    return <section ref={field} className={s.stage} aria-label={name+'의 방'} data-night={asleep} data-game={game}
        onPointerDownCapture={event=>{
            const button=(event.target as Element).closest('button')
            if (game && (button===pet.current || button===toy.current || button?.hasAttribute('data-floor'))) return
            if (game) rally.stop()
            walk.stop()
        }}>
        <RoomIllustration night={asleep}/>
        <Button variant="neutral" type="button" className={s.floor} data-floor aria-label={name+' 부르기'} disabled={!!meal}
            {...(game?rally.events:{})}
            onClick={event=>{
                if (game || !field.current) return
                const bounds=field.current.getBoundingClientRect()
                if (event.detail) void visit((event.clientX-bounds.left)/bounds.width,(event.clientY-bounds.top)/bounds.height)
                else void visit(.5,.612)
            }}
            onKeyDown={async event=>{
                if (game || blocked || !event.key.startsWith('Arrow')) return
                event.preventDefault()
                if (asleep && !await record('wake')) return
                walk.step(event.key==='ArrowRight' ? .14 : event.key==='ArrowLeft' ? -.14 : 0,
                    event.key==='ArrowUp' ? -.085 : event.key==='ArrowDown' ? .085 : 0)
            }}/>
        {mark && <span key={mark.key} aria-hidden className={s.destination}
            style={{left:mark.x*100+'%',top:mark.y*100+'%'}}><PawPrint size={19}/></span>}
        {game && <PlayBall rally={rally}/>}
        <Button variant="neutral" type="button" className={s.lamp} aria-label={asleep?'불 켜고 깨우기':'불 끄고 재우기'}
            onClick={light} disabled={blocked}><Pendant on={asleep}/></Button>
        <Button variant="neutral" type="button" ref={pet} className={s.buddy} data-reaction={playing?.kind==='tap'?'tap':undefined}
            aria-label={game ? name+' 움직이기' : name+' '+(asleep?'깨우기':'쓰다듬기')+', '+ornaments[growth.item].label}
            aria-keyshortcuts={game?'ArrowLeft ArrowRight Escape':undefined}
            {...(game?rally.events:!asleep && !meal?touch.events:{})}
            onClick={event=>{
                if (game) return
                if (asleep) light()
                else if (!event.detail && !meal && !playing) {
                    walk.stop()
                    touch.play()
                    if (!wasPetted) void record('pet')
                }
            }}
            onContextMenu={event=>event.preventDefault()} disabled={!!meal}>
            {playing && playing.kind!=='tap' && !asleep && !meal && !game ?
                <PetReaction key={playing.key} {...art} reaction={playing.kind} held={playing.held} onDone={touch.stop}/> :
                <PetArt key={game?'ball':'room'} {...art} walker={walking || game} snackFrom={meal} motion={!asleep && !game}/>}
            {asleep && <span className={s.dream} aria-hidden><i>z</i><i>z</i><i>Z</i></span>}
            {playing && !asleep && !meal && <span className={s.hello} aria-live="polite">{playing.kind==='tap'?'반가워!':'기분 좋아!'}</span>}
        </Button>
        <Button variant="neutral" type="button" ref={toy} className={s.toy} disabled={!game && blocked}
            onPointerDown={event=>{if (game && event.isPrimary) event.currentTarget.setPointerCapture(event.pointerId)}}
            aria-label={game?'공놀이 멈추기':asleep?'깨워서 공놀이':'공놀이'} onClick={play}><Ball/></Button>
        <TreatShelf trial={trial} key={care.date} care={care} asleep={asleep} name={name} buddy={pet} blocked={blocked}
            names={[session.state.self?.displayName ?? '나',session.state.partner?.displayName ?? '상대']}
            onFeed={(kind,origin)=>{pause();void feed(kind,origin)}} historyOpen={overlay==='history'}
            onHistory={()=>open('history')} close={()=>setOverlay(undefined)}/>
        <Button variant="neutral" type="button" className={s.meter} aria-label={'성장 단계 '+stage+'단계, 경험치 모으기'}
            onClick={()=>open('growth')}>
            <Sprout size={19}/>{stage}단계<GrowthGauge xp={growth.xp}/><ChevronRight size={15}/>
        </Button>
        <div className={shelf.notice} role="status">{notice}</div>
        {overlay==='growth' && <BottomSheet title="경험치 모으기" close={()=>setOverlay(undefined)}>
            <GrowthActivity growth={growth} hasTrial={!!trial}/>
        </BottomSheet>}
    </section>
}

export const CareRoom = ({session,back,openWardrobe}:CareRoomProps) => {
    const title=useRef<HTMLHeadingElement>(null)
    const {pair,growth,coupleId}=session.state
    const name=pair?.pet?.accepted ? pair.pet.name : '두리'
    useLayoutEffect(()=>{title.current?.focus({preventScroll:true})},[])
    return <main className={s.page} aria-labelledby="care-title">
        <header className={s.header}>
            <Button variant="neutral" type="button" aria-label="뒤로 가기" onClick={back}><ChevronLeft size={26}/></Button>
            <h1 id="care-title" ref={title} tabIndex={-1}>{name}</h1>
            <Button variant="neutral" type="button" className={s.closet} onClick={openWardrobe}><Shirt size={18}/>옷장</Button>
        </header>
        <div className={s.layout}>
            {growth?.care ? <CareStage key={session.state.self?.id+'-'+coupleId+'-'+growth.care.date+'-'+(pair?.pet?.accepted ? pair.pet.species : 'hamster')} session={session} growth={growth} care={growth.care}/> :
                <div className={s.missing}>
                    <p role="alert">돌봄 기록을 불러오지 못했어요.</p>
                    <Button variant="neutral" type="button" onClick={session.refresh}>다시 불러오기</Button>
                </div>}
        </div>
    </main>
}
