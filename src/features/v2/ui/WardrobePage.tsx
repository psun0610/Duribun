'use client'

import { useEffect, useLayoutEffect, useRef } from 'react'
import { watchWardrobe } from './utils/wardrobeSync'
import { Check, ChevronLeft, Coffee, Hand, Heart, LockKeyhole, Map, MapPin, Play, Sprout, Trees } from 'lucide-react'
import { petReactions } from '../types'
import { GrowthActivity } from './GrowthActivity'
import { GrowthGauge } from './GrowthGauge'
import { OrnamentIcon, PetArt } from './pet/PetArt'
import { PetReaction, ReactionIcon } from './pet/PetReaction'
import type { WardrobePageProps, WardrobeProps } from './types/wardrobe.types'
import { SECTIONS, reactionNames } from './const/wardrobe.const'
import { animals, ornaments, stages, type Pose } from './pet/const/pet.const'
import { poses, required } from './pet/const/rewards.const'
import { useWardrobe } from './hooks/useWardrobe'
import { useWardrobeTouch } from './hooks/useWardrobeTouch'
import s from './WardrobePage.module.scss'

const Wardrobe = ({session,growth}:WardrobeProps) => {
    const {checkWardrobe}=session
    useEffect(()=>checkWardrobe && watchWardrobe(checkWardrobe),[checkWardrobe,growth.revision])
    const {section,setSection,viewing,setPreview,expanded,toggleStages,map,setMap,error,saved,stage,
        item,pose,reaction,current,changed,conflict,cost,locked,goal,choose,reset,save,items} = useWardrobe({session,growth})
    const {events,play,playing,stop}=useWardrobeTouch(reaction)
    const petting=section==='쓰다듬기'
    const pet = session.state.pair?.pet
    const species = pet?.accepted ? pet.species : 'hamster'
    const busy = session.busy
    const isPreview = changed || viewing!==stage
    const art={species,count:stages[viewing-1],item,pose}
    return <>
        <section className={s.stage} aria-label="두리 모습" data-map={map} data-playing={!!playing}>
            <span className={s.badge} aria-live="polite">
                {!pet?.accepted && '예시 두리 '}
                {petting ? (current.reaction===reaction?'':'미리보기 ')+reactionNames[reaction] :
                    isPreview ? '미리 착용' : item==='none' && pose==='none' ? '기본 모습' : '착용 중'}
                {item!=='none' && ' '+ornaments[item].label}
            </span>
            {map && <div className={s.pins} aria-hidden><Coffee/><MapPin/></div>}
            <div className={s.figure} role="img" data-reaction={playing?.kind==='tap'?'tap':undefined}
                aria-label={[animals[species].label,viewing+'단계',ornaments[item].label,poses[pose]].join(', ')}>
                {playing && playing.kind!=='tap' ?
                    <PetReaction key={playing.key} {...art} reaction={playing.kind}/> :
                    <PetArt key={viewing+item+pose} {...art}/>}
            </div>
            <button type="button" className={s.figure} {...events}
                aria-label={'두리 쓰다듬기, '+reactionNames[reaction]} aria-keyshortcuts="ArrowLeft ArrowRight"
                onContextMenu={event=>event.preventDefault()}
                onClick={event=>{if (!event.detail && !playing) play()}}
                onKeyDown={event=>{
                    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return
                    event.preventDefault()
                    if (!event.repeat && !playing) play()
                }}/>
            <div role="group" aria-label="배경" className={s.scale}>
                <button type="button" aria-pressed={!map} onClick={()=>setMap(false)}><Trees size={17}/>크게 보기</button>
                <button type="button" aria-pressed={map} onClick={()=>setMap(true)}><Map size={17}/>지도에서 보기</button>
            </div>
        </section>
        <div className={s.panel}>
            {!pet?.accepted && <p className={s.hint}>마이에서 함께 키울 두리를 골라요</p>}
            <section className={s.progress} aria-label="성장">
                <b><Sprout size={17} aria-hidden/>{stage}단계</b>
                <GrowthActivity growth={growth}/>
                {cost > growth.xp ? <GrowthGauge xp={growth.xp} max={cost} label={goal}/> : <GrowthGauge xp={growth.xp}/>}
                <div className={s.next}>
                    <span>{goal}</span>
                    <button type="button" aria-expanded={expanded} aria-controls="wardrobe-stages"
                        onClick={toggleStages}>성장 단계</button>
                </div>
                <div hidden={!expanded} id="wardrobe-stages" role="group" className={s.steps} aria-label="성장 미리보기">
                    {stages.map((value,i)=><button type="button" key={value} aria-pressed={viewing===i+1}
                        aria-current={stage===i+1?'step':undefined} onClick={()=>setPreview(i+1)}>{i+1}단계</button>)}
                </div>
            </section>
            <div className={s.tabs} role="group" aria-label="소품 분류">
                {SECTIONS.map(label=><button key={label} type="button" aria-pressed={section===label}
                    onClick={()=>{stop();setSection(label)}}>{label}</button>)}
            </div>
            {petting ? <>
                <div className={s.rack+' '+s.reactions} role="group" aria-label="쓰다듬기 반응">
                    {petReactions.map(id=>
                        <button key={id} type="button" disabled={busy} aria-pressed={reaction===id}
                            onClick={()=>{choose({reaction:id});play(id)}}>
                            <span className={s.icon}><ReactionIcon species={species} reaction={id}/>
                                {reaction===id && <Check size={18} className={s.check} aria-hidden/>}
                            </span>
                            {reactionNames[id]}
                            <small>{current.reaction===id ? '적용 중' : reaction===id ? '미리보기' : ''}</small>
                        </button>)}
                </div>
                <div className={s.replay}>
                    <button type="button" onClick={()=>play()}><Play size={15}/>다시 보기</button>
                </div>
            </> : <>
            <div className={s.rack} role="group" aria-label="소품">
                {items.map(id=>{
                    const condition = required(id,growth)
                    return <button key={id} type="button" aria-pressed={item===id}
                        disabled={busy} onClick={()=>choose({item:item===id?'none':id})}>
                        <span className={s.icon}><OrnamentIcon item={id}/>
                            {item===id && <Check size={18} className={s.check} aria-hidden/>}
                        </span>
                        {ornaments[id].label}
                        <small>{condition ? <><LockKeyhole size={12} aria-hidden/>{condition}</> :
                            growth.item===id ? '착용 중' : '보유'}</small>
                    </button>
                })}
                {!items.length && <p>아직 모은 소품이 없어요.</p>}
            </div>
            <h2>포즈</h2>
            <div className={s.poses} role="group" aria-label="포즈">
                {(Object.keys(poses) as Pose[]).map(id=>
                    <button key={id} type="button" disabled={busy} aria-pressed={pose===id} onClick={()=>choose({pose:id})}>
                        {id==='wave' ? <Hand size={16}/> : id==='special' ? <Heart size={16}/> : null}
                        {poses[id]}
                        {required(id,growth) && <LockKeyhole size={13} aria-label="잠김"/>}
                    </button>)}
            </div>
            </>}
            <div className={s.footer}>
                {conflict && !busy ? <p role="alert">두리가 달라졌어요. 최신 모습으로 다시 골라 주세요.</p> :
                    error ? <p role="alert">{error}</p> : saved && <p role="status">둘의 두리에 저장했어요.</p>}
                <button type="button" disabled={busy || !isPreview} onClick={()=>{stop();reset()}}>
                    {conflict ? '최신 모습 보기' : '원래대로'}
                </button>
                {!conflict && <button type="button" className={s.save} disabled={!changed || !!locked || busy} onClick={save}>
                    {busy ? '저장 중…' : locked === '첫 방문' ? '첫 방문 후 열려요' :
                        locked ? '더 자라면 열려요' : changed ? '우리 두리에 적용' :
                        petting ? '적용 중' : growth.item==='none' && growth.pose==='none' ? '기본 모습' : '착용 중'}
                </button>}
            </div>
        </div>
    </>
}

export const WardrobePage = ({session,back}:WardrobePageProps) => {
    const title=useRef<HTMLHeadingElement>(null)
    const {growth,pair,self,partner}=session.state
    const name=pair?.pet?.accepted ? pair.pet.name : '두리'
    useLayoutEffect(()=>{title.current?.focus({preventScroll:true})},[])
    return <main className={s.page} aria-labelledby="wardrobe-title">
        <header className={s.header}>
            <button type="button" onClick={back} aria-label="뒤로 가기"><ChevronLeft size={24}/>두리번</button>
            <div><span>{self?.displayName}</span><Heart size={16} aria-hidden/><span>{partner?.displayName}</span></div>
        </header>
        <div className={s.layout}>
            <h1 id="wardrobe-title" tabIndex={-1} ref={title}>{name}의 옷장</h1>
            {growth ? <Wardrobe session={session} growth={growth}/> :
                <div className={s.panel}>
                    <p role="alert">두리의 모습을 불러오지 못했어요.</p>
                    <button type="button" onClick={session.refresh}>다시 불러오기</button>
                </div>}
        </div>
    </main>
}
