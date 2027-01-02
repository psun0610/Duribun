'use client'
import { ErrorState } from '@/components/ui/ErrorState'

import { roomMotion } from '@/components/ui/motion'

import { PullRefresh } from '../PullRefresh'

import { Button } from '@/components/ui/Button'
import { Photo } from '../pairBooks/House'
import {memo,useCallback,useEffect,useLayoutEffect,useRef,useState,type ComponentProps} from 'react'
import {BookHeart,NotebookPen,ChevronLeft,Hand,Heart,House,PawPrint,Settings,X} from 'lucide-react'

import type {Session} from '../types/ui.types'
import type {CareStageProps,Meal,TrialSnackProps} from '../types/careRoom.types'
import {useRoomCare} from '../hooks/useRoomCare'
import {useTrialSnack} from '../hooks/useTrialSnack'
import {useSnackBridge} from '../hooks/useSnackBridge'
import {careDate} from '../utils/careRoom.utils'
import {History} from '../TreatShelf'
import {TrialSnackOffer} from '../TrialSnackOffer'
import {GrowthActivity} from '../GrowthActivity'
import {GrowthGauge} from '../GrowthGauge'
import { BottomSheet } from '@/components/ui/BottomSheet'
import {Ball} from '../SnackTable'
import {FoodIcon} from '../pet/FoodIcon'
import {Details, Events, PairBooks, SkyLetter, useHouse, useMoment} from '../pairBooks/PairBooks'
import shelf from '../TreatShelf.module.scss'

import {Buddy} from './Buddy'
import {DoorScene} from './DoorScene'
import {RoomArt} from './RoomArt'
import {RiverArt} from './RiverArt'
import {type Dot,type Snapshot,W,H,tray,tapPet,reachesTen} from './roomEngine'
import {RoomPresence} from './RoomPresence'
import {useScene} from './useScene'
import {participant,useRoomInput} from './useRoomInput'
import style from './PairRoom.module.scss'
import './roomScenes.scss'

type Props={session:Session;back:()=>void;wardrobe:()=>void;notebook:()=>void;configure:()=>void;suspended?:boolean}
type Art=ComponentProps<typeof Buddy>
type Layer='history'|'growth'|'special'
const ordered=<T,>(seat:number,mine:T,other:T)=>seat?[other,mine]:[mine,other]
const at=(p:Dot)=>({left:p.x/W*100+'%',top:p.y/H*100+'%'})
const Pet=memo(Buddy)
type Food=ComponentProps<typeof FoodIcon>['food']
const mealIcon=(meal:NonNullable<Snapshot['snacks'][number]>,special:Food)=>meal.kind==='special'?special:meal.kind
const Room=memo(RoomArt)
const River=memo(RiverArt)
const Decoration=memo(Events)
const Letter=memo(SkyLetter)

const Confetti=memo(function Confetti(){
    return <div aria-hidden className="twinConfetti">
        {Array.from({length:28},(_,i)=><i key={i}/>)}
    </div>
})
const asleepKst=()=>{const h=(new Date().getUTCHours()+9)%24;return h>=19||h<6}
function useNight(){
    const [night,set]=useState(false)
    useEffect(()=>{
        let timer=0
        const update=()=>{
            set(asleepKst())
            const date=new Date(Date.now()+9*3600000)
            date.setUTCHours(date.getUTCHours()<6?6:date.getUTCHours()<19?19:30,0,0,0)
            clearTimeout(timer)
            timer=window.setTimeout(update,Math.max(1000,date.getTime()-Date.now()-9*3600000))
        }
        update()
        document.addEventListener('visibilitychange',update)
        return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',update)}
    },[])
    return night
}

function Outdoor({busy,linked,sketch,watch,sunset,toggle}:{
    busy:boolean;linked:boolean;sketch:(b:boolean)=>void;watch:(b:boolean)=>void;sunset:boolean;toggle:()=>void
}){
    const {pic,open}=useHouse()
    const special=useMoment()
    const night=useNight()
    const showStars=special.event?.kind==='sky'
    return <>
        <River sunset={!showStars&&sunset} night={showStars||night&&!sunset}/>
        <Button variant="neutral" type="button" className="sun" disabled={busy||showStars}
            aria-label={sunset?(night?'밤으로':'낮으로'):'노을 보기'} onClick={toggle}/>
        <div className="twinLetter" onPointerDown={e=>e.stopPropagation()}>
            <Letter dual={linked} locked={busy} onSketch={sketch} onWatch={watch} sunset={sunset}/>
        </div>
        <Button variant="neutral" className="print" type="button" aria-label="우리 사진 보기" disabled={busy} onClick={()=>open({kind:'frame',i:0})}>
            <span>{pic?.src?<span className="picnicCrop"><Photo pic={pic}/></span>:<Heart size={24} fill="#ff91a0" aria-hidden/>}</span>
        </Button>
    </>
}

function Pets({pets,people,names,frame,seat,act,food,locked}:{
    pets:Art[];people:string[];names:string[];frame:Snapshot;seat:number
    act:ReturnType<typeof useScene>['act'];food:ComponentProps<typeof FoodIcon>['food'];locked:boolean
}){
    const [a,b]=frame.pets
    const mid=at({x:(a.x+b.x)/2,y:(a.y+b.y)/2-103})
    return <>
        {frame.trip&&<DoorScene trip={frame.trip} viewer={seat} people={people} pets={pets}
            accept={yes=>act({type:yes?'accept':'cancel'})}/>}
        {frame.prints.map((p,i)=>p.stamp?<span key={i+'-'+p.stamp} className="twinTrack" style={at(p)}>
            <PawPrint fill="currentColor" aria-hidden/></span>:null)}
        {frame.target!==null&&<i className="twinLanding" style={at({x:frame.target,y:.64*H})}/>}
        {frame.pets.map((p,i)=><Button variant="neutral" key={i} type="button" className="twinBuddy" data-use="rub" data-pet={i}
            data-meet={frame.bond??undefined} data-watching={frame.watching&&p.motion==='idle'?(p.x<W/2?'left':'right'):undefined}
            data-mine={i===seat}
            aria-label={names[i]+(i===seat?' 인사':' 안기 또는 뽀뽀')+', 길게 눌러 쓰다듬기'}
            disabled={locked||participant(frame,i)||!!frame.snacks[i]}
            onClick={e=>{if(e.detail===0)act({type:tapPet(seat,i)})}}
            style={{...at(p),zIndex:frame.holder===i?7:p.y>frame.pets[1-i].y?6:5}}>
            <span className="twinBody" style={{transform:'translateY('+(-p.jump/90*100)+'%)'}}>
                <Pet {...pets[i]} food={frame.snacks[i]?mealIcon(frame.snacks[i],food):undefined} motion={p.motion} face={p.face}/>
                {p.motion==='happy'&&!frame.bond&&<Heart className="tinyBeat" fill="#ff7699" aria-hidden/>}
                {p.motion==='rub'&&<span className="twinRub"><Hand fill="#fff1de"/><Heart fill="#ff729b"/></span>}
                {p.motion==='sleep'&&<span className="dream">z Z</span>}
            </span>
        </Button>)}
        {frame.bond&&<span key={frame.heart} data-bond={frame.bond} style={mid}><Heart fill="#ff729b"/></span>}
        {frame.twoHands&&<span className="ourHeart" style={mid}><Heart fill="#ff6295"/></span>}
        {frame.snacks.map((meal,i)=>{
            if(!meal||meal.time>=590)return null
            const p=frame.pets[i],start=i===seat?meal.start:{x:i?-28:W+28,y:p.y-12}
            const t=meal.time/590,k=t*t*(3-2*t)
            const lift=Math.min(46,Math.hypot(start.x-p.x,start.y-p.y+39)*.22)
            const position={x:start.x+(p.x-start.x)*k,y:start.y+(p.y-39-start.y)*k-lift*Math.sin(Math.PI*t)}
            return <div key={i} style={at(position)} className="twinBite" data-delivery={seat===i?'give':'receive'}>
                {i!==seat&&<span className={'mitten hand'+i}/>}
                <FoodIcon food={mealIcon(meal,food)}/>
            </div>
        })}
    </>
}

function PlaySpace({session,growth,care,back,wardrobe,notebook,configure,suspended}: Props&CareStageProps){
    const {coupleId,self,partner,status,now,pair}=session.state
    const seat=growth.seat??0
    const [layer,open]=useState<Layer>()
    const [outside,goOutside]=useState(false)
    const [homeward,headHome]=useState(false)
    const outing=useRef<HTMLDialogElement>(null)
    const [sunset,dusk]=useState(false)
    const [books,reading]=useState(false)
    const [sketch,draw]=useState(false)
    const greeted=useRef(false)
    const [spark,gleam]=useState(false)
    const night=useNight()
    const {notice,record}=useRoomCare({session,growth,care})
    const {food,label}=careDate(care.date)
    const entering=homeward&&!outside
    const paused=!!(suspended||books||layer||homeward)
    const pending=useRef('')
    const round=useRef<{id:string;started:number;ready:Promise<boolean>;claimed:boolean}|null>(null)
    const title=useRef<HTMLHeadingElement>(null)
    const [trialButton]=useState(()=>({current:null as HTMLButtonElement|null}))
    const paid=care.day.shared?.catch||care.day.events.some(e=>e.actor===care.actor&&e.kind==='catch')
    const alive=useRef(false)
    const caught=useRef<number|null>(null)
    const today=useRef(care.date)
    useLayoutEffect(()=>{
        today.current=care.date
        round.current=null
        pending.current=''
    },[care.date])
    const celebrated=useRef('')
    const [burst,celebrate]=useState('')
    useEffect(()=>{
        if(!burst)return
        const timer=setTimeout(()=>celebrate(''),1250)
        return ()=>clearTimeout(timer)
    },[burst])
    const [delivery,setDelivery]=useState<{origin:Dot;kind:Meal;sent?:boolean}>()
    useEffect(()=>{
        if(!delivery?.sent)return
        const timer=setTimeout(()=>setDelivery(undefined),4000)
        return ()=>clearTimeout(timer)
    },[delivery])
    const onFrame=(f:Snapshot)=>{
        if(delivery&&f.snacks[seat])setDelivery(undefined)
        // Both screens celebrate the same rally. Participation and daily XP are checked separately.
        if(f.ball&&reachesTen(f,celebrated.current)){
            celebrated.current=f.ball.round
            celebrate(f.ball.round)
        }
        if(!f.ball||!participant(f,seat)||f.ball.round!==pending.current)return
        if(f.ball.owner!==seat&&!f.ball.eligible)return
        const id=f.ball.round
        if(round.current?.id!==id){
            round.current={id,started:performance.now(),ready:record('play',{roundId:id}),claimed:false}
        }
        const entry=round.current
        if(f.combo<10||paid||caught.current===care.date||entry.claimed)return
        entry.claimed=true
        void (async()=>{
            if(!await entry.ready)return
            const wait=2300-(performance.now()-entry.started)
            if(wait>0)await new Promise<void>(done=>setTimeout(done,wait))
            if(!alive.current||caught.current===care.date||today.current!==care.date)return
            if(await record('catch',{roundId:id,combo:10})&&alive.current){caught.current=care.date;gleam(true)}
        })()
    }
    const {frame:s,act,linked,stale,notify}=useScene({
        coupleId:coupleId??'',selfId:self?.id??'',seat,active:!!session.api.subscribe&&status==='active',
        paused:!!(suspended||books||layer||homeward&&outside),leaving:homeward&&outside,asleep:!!growth.asleep,onOutside:goOutside,outside,onFrame,
    })
    const walking=!!s.trip
    const eating=!!s.snacks[seat]
    const blocked=session.busy||eating||!!delivery
    const busy=!!delivery||paused||walking||!!s.ball||s.snacks.some(Boolean)||s.holder!==-1
    const selected=growth.pet??(pair?.pet?.accepted?pair.pet:null)
    const friend=growth.partner
    const mine:Art={species:selected?.species??'hamster',item:growth.item,reaction:growth.reaction??'heart',count:growth.xp,pose:growth.pose}
    const theirs:Art=friend?{species:friend.pet.species,item:friend.item,reaction:friend.reaction,count:friend.xp,pose:friend.pose}:mine
    const pets=ordered(seat,mine,theirs)
    const name=selected?.name||'두리'
    const names=ordered(seat,name,friend?.pet.name||'두리')
    const people=ordered(seat,self?.displayName||'나',partner?.displayName||'상대')
    const accept=s.trip?.phase==='waiting'&&s.trip.first!==seat
    const hasBridge=useSnackBridge()
    const [special,reward]=useState(false)
    const trial:TrialSnackProps|undefined=(hasBridge||layer==='special')&&self?.id&&coupleId&&status==='active'?{
        selfId:self.id,coupleId,serverTime:now,isOpen:layer==='special',open:()=>open('special'),
        onEarned:()=>{reward(true);open(undefined)},
    }:undefined
    const snack=useTrialSnack(trial,care,()=>open(undefined),trialButton)
    const petRecorded=care.day.events.some(e=>e.kind==='pet'&&e.actor===care.actor)
    const canOffer=care.kind&&!blocked&&!s.ball&&!walking
    const feed=async(origin:Dot,kind:Meal)=>{
        if(!canOffer)return
        setDelivery({origin,kind})
        if(!await record(kind)||!alive.current||today.current!==care.date){
            setDelivery(undefined)
            return
        }
        setDelivery({origin,kind,sent:true})
        act({type:'feed',x:origin.x,y:origin.y,meal:kind})
        if(kind==='cookie')gleam(true)
    }
    const input=useRoomInput({s,seat,locked:paused||walking||sketch,blocked,act,food:care.kind,
        willing:id=>{pending.current=id},wake:()=>{if(!blocked)void record('wake')},
        report:()=>{if(!petRecorded&&!blocked&&!s.ball)void record('pet')},
        feed})
    const nowAct=useRef(act)
    useLayoutEffect(()=>{nowAct.current=act})
    const watch=useCallback((show:boolean)=>nowAct.current({type:show?'watch':'finish'}),[])
    useLayoutEffect(()=>{
        alive.current=true
        return ()=>{alive.current=false}
    },[])
    useLayoutEffect(()=>{
        // A picnic occupies one level of the same Back stack as the wardrobe and books.
        const dialog=outing.current
        dialog?.showModal()
        title.current?.focus({preventScroll:true})
        return ()=>dialog?.close()
    },[outside])
    useEffect(()=>{
        if(!homeward)return
        const motion=matchMedia('(prefers-reduced-motion: reduce)')
        const arrive=()=>{
            dusk(false)
            goOutside(false)
            if(!outside||motion.matches)headHome(false)
        }
        const timer=window.setTimeout(arrive,motion.matches?0:outside?roomMotion.walkHome:roomMotion.enter)
        motion.addEventListener('change',arrive)
        return ()=>{
            clearTimeout(timer)
            motion.removeEventListener('change',arrive)
        }
    },[homeward,outside])
    useEffect(()=>{
        if(!paused&&special){
            const id=requestAnimationFrame(()=>{
                reward(false)
                act({type:'feed',x:tray.x,y:tray.y,meal:'special'})
            })
            return ()=>cancelAnimationFrame(id)
        }
    },[paused,act,special])
    useEffect(()=>{
        if(!spark)return
        const id=setTimeout(()=>gleam(false),1600)
        return ()=>clearTimeout(id)
    },[spark])
    const walk=async()=>{
        if(accept){act({type:'accept'});return}
        if(busy)return
        if(s.resting){
            if(await record('wake'))requestAnimationFrame(()=>nowAct.current({type:'invite'}))
            return
        }
        act({type:'invite'})
    }
    const leave=()=>{
        if(!outside)return back()
        if(paused||sketch)return
        pending.current=''
        headHome(true)
    }
    const callout=notice||(input.miss?'두리에게 조금 더 가까이 주세요.':'')
    const scene=(
        <main data-refresh-page className={style.root+' pairRoom'} aria-labelledby="pair-heading" data-outside={outside}>
            <div className={'twinFloor'+(sunset?' sunset':'')} data-night={s.resting} data-combo={s.combo}
                role="group" aria-label={name+'의 놀이 공간'} {...input.events} onContextMenu={e=>e.preventDefault()}>
                <div data-pull-ignore className="twinScene" data-player={input.player} data-playing={!!s.ball}>
                    {outside?<Outdoor busy={busy} linked={linked} sketch={draw} watch={watch} sunset={sunset} toggle={()=>dusk(v=>!v)}/>:
                        <Room night={s.resting} skyNight={night||s.resting} playing={busy}
                            onLight={()=>{if(!blocked)void record(s.resting?'wake':'sleep')}} onCloset={wardrobe}/>}
                    <Decoration outdoor={outside} night={night} busy={busy||sketch}/>
                    {!outside&&<Details i={0} disabled={busy} trip={{open:entering||!!s.trip&&s.trip.phase!=='returning',accept}} go={walk} night={night}/>}
                    {homeward?<div aria-hidden className="doorScene" data-phase={entering?"entering":"homeward"}>
                        {s.pets.map((p,i)=><div key={i} className="doorPet" style={{
                            ...at(p),animationDuration:(entering?roomMotion.enter:roomMotion.walkHome)+'ms',zIndex:p.y>s.pets[1-i].y?2:1,
                        }}>
                            <Pet {...pets[i]} motion="walk" face={entering?"right":"left"}/>
                        </div>)}
                    </div>:<Pets {...{pets,people,names,seat,act,food}} frame={s} locked={walking||paused}/>}
                    {delivery&&!eating&&<div className="twinBite twinPending" style={at(delivery.origin)}>
                        <FoodIcon food={delivery.kind}/>
                    </div>}
                    {snack.isEligible&&trial&&!snack.done&&!special&&!delivery&&!eating&&
                        <Button variant="neutral" type="button" ref={trialButton} className="twinThing twinTreat"
                            style={at(care.kind?{x:tray.x+64,y:tray.y}:tray)}
                            disabled={busy||sketch} onClick={trial.open} aria-label={label+' 특별 간식 광고'}>
                            <FoodIcon food={food}/><span>광고</span>
                        </Button>}
                    {care.kind&&!eating&&!delivery&&<Button variant="neutral" data-use="cookie" type="button" className="twinCookie twinThing"
                        aria-label={care.kind==='cookie'?'쿠키 주기':'우유 주기'} disabled={!canOffer}
                        onClick={e=>{if(!e.detail&&care.kind)void feed(tray,care.kind)}}
                        style={at(input.drag?.kind==='cookie'?input.drag:tray)}><FoodIcon food={care.kind}/></Button>}
                    <Button variant="neutral" data-use="ball" type="button" className="twinBall twinThing" aria-label="공 던지기"
                        disabled={busy&&s.holder!==seat||!!s.ball||blocked}
                        onClick={e=>{if(!e.detail)input.toss()}}
                        style={{...at(input.drag?.kind==='ball'?input.drag:s.ballAt),rotate:s.ballAt.angle+'rad'}}
                        data-held={s.holder!==-1}><Ball/></Button>
                    {input.player&&<Button variant="neutral" type="button" className="twinHug" onClick={()=>{
                        if(s.ball){pending.current='';act({type:'leave',round:s.ball.round})}
                    }}><X/>그만하기</Button>}
                    <div className="twinNote" role="status">
                        {burst&&burst===s.ball?.round&&<Confetti key={burst}/>}
                        {callout?<span>{callout}</span>:s.combo>0?<span className="twinCombo" key={s.combo}><strong>{s.combo} COMBO</strong></span>:null}
                    </div>
                </div>
                <header className="roomTop">
                    <PullRefresh route blocked={!!(busy || blocked || sketch || s.ball || outside || input.drag)} pending={busy}/>
                    <Button variant="neutral" type="button" aria-label={outside?'방으로 돌아가기':'뒤로 가기'} onClick={leave} disabled={sketch||homeward}>
                        {outside?<House/>:<ChevronLeft/>}
                    </Button>
                    <h1 ref={title} id="pair-heading" tabIndex={-1}>{name}</h1>
                    <RoomPresence name={partner?.displayName||"상대"} linked={linked} outside={outside} greeted={greeted}/>
                    <Button variant="neutral" type="button" aria-label="수첩" onClick={notebook} disabled={busy||sketch}><NotebookPen/>수첩</Button>
                    {session.state.pair && (growth.pet || !session.state.pair.pet?.accepted) &&
                        <Button variant="neutral" type="button" className="petSettings" aria-label="이름과 모습 변경"
                            aria-haspopup="dialog" onClick={configure} disabled={busy||sketch}><Settings aria-hidden/></Button>}
                </header>
                <footer className="roomBottom">
                    <Button variant="neutral" type="button" className="gain" data-spark={spark} aria-label="경험치 모으기"
                        disabled={busy||sketch} onClick={()=>open('growth')}>
                        <span>{name}</span><GrowthGauge xp={growth.xp} label={name+' 성장'}/>
                    </Button>
                    {!s.ball&&<Button size="text" variant="neutral" type="button" disabled={busy||sketch} onClick={()=>open('history')}><BookHeart/>돌봄 기록</Button>}
                </footer>
            </div>
        </main>
    )
    return <PairBooks session={session} stale={stale} notify={notify} onPanel={reading}>
        {outside?<dialog className="pairOuting" ref={outing} aria-label="산책" data-closing={homeward||undefined}
            onCancel={e=>{e.preventDefault();leave()}}>{scene}</dialog>:scene}
        {layer==='history'&&<BottomSheet title="돌봄 기록" className={shelf.dialog} close={()=>open(undefined)}>
            <History care={care} trial={trial} names={[self?.displayName??'나',partner?.displayName??'상대']}/>
        </BottomSheet>}
        {layer==='special'&&<TrialSnackOffer snack={snack} date={care.date}/>}
        {layer==='growth'&&<BottomSheet title="경험치 모으기" close={()=>open(undefined)}>
            <GrowthActivity growth={growth} hasTrial={!!trial}/>
        </BottomSheet>}
    </PairBooks>
}
export function PairRoom({session,...props}:Props){
    const {growth,self,coupleId}=session.state
    if(!growth?.care)return <main><ErrorState message="돌봄 기록을 불러오지 못했어요." retry={session.refresh} label="다시 불러오기"/>
        <Button variant="neutral" type="button" onClick={props.back}>뒤로 가기</Button></main>
    return <PlaySpace key={self?.id+'-'+coupleId} session={session} {...props} growth={growth} care={growth.care}/>
}
