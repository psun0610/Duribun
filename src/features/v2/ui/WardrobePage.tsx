'use client'
import { ErrorState } from '@/components/ui/ErrorState'

import { PullRefresh } from './PullRefresh'

import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { useLayoutEffect, useRef } from 'react'
import { Check, ChevronLeft, Coffee, Hand, Heart, LockKeyhole, Map, MapPin, Maximize2, Play, Shirt, Store } from 'lucide-react'
import { petReactions } from '../types'
import { PetArt } from './pet/PetArt'
import { PetReaction, ReactionIcon } from './pet/PetReaction'
import type { WardrobePageProps, WardrobeProps } from './types/wardrobe.types'
import { reactionNames } from './const/wardrobe.const'
import { animals, ornaments, stageFor, type Pose } from './pet/const/pet.const'
import { poses, required } from './pet/const/rewards.const'
import { useWardrobe } from './hooks/useWardrobe'
import { useWardrobeTouch } from './hooks/useWardrobeTouch'
import { ShopRack } from './ShopRack'
import s from './WardrobePage.module.scss'

const Wardrobe = ({session,growth,back}:WardrobePageProps & WardrobeProps) => {
    const {shop,switchShop,map,setMap,error,notice,busy,claiming,claim,gift,
        item,pose,reaction,current,changed,conflict,locked,choose,reset,save}=useWardrobe({session,growth})
    const {events,play,playing,stop}=useWardrobeTouch(reaction)
    const pet=session.state.pair?.pet
    const species=growth.pet?.species ?? (pet?.accepted ? pet.species : 'hamster')
    const art={species,count:growth.xp,item,pose}
    const rack={item,growth,busy:busy||conflict,select:(next:typeof item)=>{stop();choose({item:next})}}
    const panel=useRef<HTMLDivElement>(null)
    const browse=(open:boolean)=>{
        if (open===shop || conflict || busy) return
        stop()
        switchShop(open)
        window.scrollTo(0,0)
        panel.current?.scrollTo(0,0)
    }
    return <>
        <header className={s.header}>
            <PullRefresh route blocked={busy || changed || conflict} pending={busy}/>
            <Button variant="neutral" type="button" onClick={back} aria-label="뒤로 가기"><ChevronLeft size={26}/></Button>
            <div role="group" aria-label="꾸미기">
                <Button variant="neutral" type="button" aria-pressed={!shop} disabled={busy||conflict} onClick={()=>browse(false)}>
                    <Shirt size={17} aria-hidden/>옷장</Button>
                <Button variant="neutral" type="button" aria-pressed={shop} disabled={busy||conflict} onClick={()=>browse(true)}>
                    <Store size={17} aria-hidden/>상점</Button>
            </div>
        </header>
        <div className={s.layout}>
            <section className={s.stage} aria-label="두리 모습" data-map={map} data-playing={!!playing}>
                <span className={s.badge} aria-live="polite">
                    {!growth.pet && !pet?.accepted && '예시 두리 '}
                    {changed ? '미리보기' : item==='none' && pose==='none' ? '기본 모습' : '착용 중'}
                    {item!=='none' && ' '+ornaments[item].label}
                </span>
                {map && <div className={s.pins} aria-hidden><Coffee/><MapPin/></div>}
                <div className={s.figure} role="img" data-reaction={playing?.kind==='tap'?'tap':undefined}
                    aria-label={[animals[species].label,stageFor(growth.xp)+'단계',ornaments[item].label,poses[pose]].join(', ')}>
                    {playing && playing.kind!=='tap' ?
                        <PetReaction key={playing.key} {...art} reaction={playing.kind} held={playing.held} onDone={stop}/> :
                        <PetArt key={item+pose} {...art}/>}
                </div>
                <Button variant="neutral" type="button" className={s.figure} {...events}
                    aria-label={'두리 쓰다듬기, '+reactionNames[reaction]} aria-keyshortcuts="ArrowLeft ArrowRight"
                    onContextMenu={event=>event.preventDefault()}
                    onClick={event=>{if (!event.detail && !playing) play()}}
                    onKeyDown={event=>{
                        if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return
                        event.preventDefault()
                        if (!event.repeat && !playing) play()
                    }}/>
                <div role="group" aria-label="배경" className={s.scale}>
                    <Button variant="neutral" type="button" aria-pressed={!map} onClick={()=>setMap(false)}><Maximize2 size={14}/>크게 보기</Button>
                    <Button variant="neutral" type="button" aria-pressed={map} onClick={()=>setMap(true)}><Map size={15}/>지도에서 보기</Button>
                </div>
            </section>
            <div className={s.panel} ref={panel}>
                {!growth.pet && !pet?.accepted && <p className={s.hint}>마이에서 함께 키울 두리를 골라요</p>}
                {shop ? <>
                    <ShopRack {...rack} section="추천"/>
                    <ShopRack {...rack} section="무료 보상"/>
                </> : <>
                    <ShopRack {...rack} section="내 소품"/>
                    <section aria-label="포즈">
                        <h2>포즈</h2>
                        <div className={s.poses} role="group" aria-label="포즈">
                            {(Object.keys(poses) as Pose[]).map(id=>
                                <Button size="text" variant="neutral" key={id} type="button" disabled={busy||conflict} aria-pressed={pose===id}
                                    onClick={()=>{stop();choose({pose:id})}}>
                                    {id==='wave' ? <Hand size={16}/> : id==='special' ? <Heart size={16}/> : null}
                                    {poses[id]}
                                    {required(id,growth) && <LockKeyhole size={13} aria-label="잠김"/>}
                                </Button>)}
                        </div>
                    </section>
                    <section aria-label="쓰다듬기">
                        <div className={s.replay}>
                            <h2>쓰다듬기</h2>
                            <Button size="text" variant="neutral" type="button" onClick={()=>play()}><Play size={13}/>다시 보기</Button>
                        </div>
                        <div className={s.rack+' '+s.reactions} role="group" aria-label="쓰다듬기 반응">
                            {petReactions.map(id=>
                                <Button variant="neutral" key={id} type="button" disabled={busy||conflict} aria-pressed={reaction===id}
                                    aria-description={current.reaction===id ? '현재 저장된 선택' : undefined}
                                    onClick={()=>{choose({reaction:id});play(id)}}>
                                    <span className={s.icon}><ReactionIcon species={species} reaction={id}/>
                                        {current.reaction===id && <Check size={18} className={s.check} aria-hidden/>}
                                    </span>
                                    {reactionNames[id]}
                                    {current.reaction!==id && reaction===id && <small>미리보기</small>}
                                </Button>)}
                        </div>
                    </section>
                </>}
            </div>
            <FixedBottomCTA layout="row" className={s.footer}>
                {conflict ? <p role="alert">두리가 달라졌어요. 최신 모습으로 다시 골라 주세요.</p> :
                    error ? <p role="alert">{error}</p> :
                    notice ? <p role="status">{notice}</p> :
                    locked ? <p role="status"><LockKeyhole size={14} aria-hidden/>{locked}</p> : null}
                <Button variant="neutral" size="lg" type="button" disabled={busy || !changed} onClick={()=>{stop();reset()}}>
                    {conflict ? '최신 모습 보기' : '원래대로'}
                </Button>
                {!conflict && (gift ?
                    <Button variant="primary" size="lg" type="button" className={s.save} disabled={busy || !growth.care} onClick={claim}>
                        {claiming ? '받는 중…' : '무료로 받기'}
                    </Button> :
                    <Button variant="primary" size="lg" type="button" className={s.save} disabled={!changed || !!locked || busy} onClick={save}>
                        우리 두리에 적용
                    </Button>)}
            </FixedBottomCTA>
        </div>
    </>
}

export const WardrobePage = ({session,back}:WardrobePageProps) => {
    const title=useRef<HTMLHeadingElement>(null)
    const {growth,pair}=session.state
    const name=growth?.pet?.name ?? (pair?.pet?.accepted ? pair.pet.name : '두리')
    useLayoutEffect(()=>{title.current?.focus({preventScroll:true})},[])
    return <main data-refresh-page className={s.page} aria-labelledby="wardrobe-title">
        <h1 id="wardrobe-title" tabIndex={-1} ref={title}>{name}의 옷장</h1>
        {growth ? <Wardrobe key={session.state.coupleId} session={session} growth={growth} back={back}/> :
            <div className={s.failure}>
                <Button variant="neutral" type="button" onClick={back}>뒤로 가기</Button>
                <ErrorState message="두리의 모습을 불러오지 못했어요." retry={session.refresh} label="다시 불러오기"/>
            </div>}
    </main>
}
