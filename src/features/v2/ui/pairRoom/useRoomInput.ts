import {useCallback,useEffect,useRef,useState,type PointerEvent,type KeyboardEvent} from 'react'
import {W,H,toy,dist,tapPet,type Action,type Command,type Input,type Snapshot,type Dot} from './roomEngine'
import type {Meal} from '../types/careRoom.types'

interface Controls {
    s:Snapshot
    seat:number
    locked:boolean
    blocked:boolean
    act:(c:Command)=>void
    feed:(p:Dot,kind:Meal)=>void
    food:Meal|null
    wake:()=>void
    report:()=>void
    willing:(id:string)=>void
}
type Grip={id:number;kind:Action|'aim';start:Input;last:Input;samples:Input[];moved:boolean;held:boolean;sent:number;pet:number}
type Drag=Dot&{kind:'ball'|'cookie'}
const point=(e:PointerEvent<HTMLDivElement>)=>{
    const r=e.currentTarget.getBoundingClientRect()
    return {x:Math.max(0,Math.min(W,(e.clientX-r.left)*W/r.width)),
        y:Math.max(0,Math.min(H,(e.clientY-r.top)*H/r.height)),t:e.timeStamp}
}
export const participant=(s:Snapshot,i:number)=>!!s.ball&&(s.ball.owner===i||s.ball.joined)
export function useRoomInput({s,seat,locked,blocked,act,food,feed,wake,report,willing}:Controls){
    const [drag,dragTo]=useState<Drag>()
    const [miss,setMiss]=useState(false)
    const hand=useRef<Grip|null>(null)
    const longPress=useRef<number>(0)
    const keep=useRef<number>(0)
    const player=participant(s,seat)
    const pet=s.pets[seat]
    function clear(){
        clearTimeout(longPress.current)
        clearTimeout(keep.current)
        dragTo(undefined)
        hand.current=null
    }
    const cancel=useCallback(()=>{
        if(hand.current?.held||hand.current?.kind==='ball')act({type:'release',index:hand.current.pet})
        clear()
    },[act])
    useEffect(()=>{
        const stop=()=>{if(hand.current)cancel()}
        window.addEventListener('blur',stop)
        document.addEventListener('visibilitychange',stop)
        return ()=>{window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',stop);stop()}
    },[cancel])
    useEffect(()=>{if(locked&&hand.current)cancel()},[locked,cancel])
    useEffect(()=>{
        if(!miss)return
        const timeout=setTimeout(()=>setMiss(false),1800)
        return ()=>clearTimeout(timeout)
    },[miss])
    function toss(p:Dot,vx:number,vy:number,tap=false){
        const round=crypto.randomUUID()
        willing(round)
        act({type:'throw',round,x:p.x,y:p.y,vx,vy,tap})
    }
    function begin(e:PointerEvent<HTMLDivElement>){
        const target=e.target as Element
        if(e.button!==0||locked||target.closest('[data-sky],.outingInvite,button:not([data-use])'))return
        if(!e.isPrimary||hand.current){cancel();return}
        if(s.resting){wake();return}
        const button=target.closest<HTMLButtonElement>('[data-use]')
        if(button?.disabled||button?.getAttribute('aria-disabled')==='true')return
        const kind=player?'aim':(button?.dataset.use as Action||'floor')
        if(!player&&s.snacks[seat]||kind==='ball'&&(s.holder!==-1||blocked)||kind==='cookie'&&(blocked||!food))return
        const p=point(e)
        e.currentTarget.setPointerCapture(e.pointerId)
        const g:Grip={id:e.pointerId,kind,start:p,last:p,samples:[p],moved:false,held:false,sent:0,pet:Number(button?.dataset.pet??seat)}
        hand.current=g
        // Auto-join gives control immediately. Only actual play before the milestone earns a reward.
        if(kind==='aim'&&s.ball&&s.combo<10)willing(s.ball.round)
        if(kind==='aim')act({type:'aim',x:p.x})
        if(kind==='floor')act({type:'walk',x:p.x,y:p.y})
        if(kind==='ball'){act({type:'hold'});dragTo({kind,x:toy.x,y:toy.y-10})}
        if(kind==='cookie')dragTo({kind,x:p.x,y:p.y})
        if(kind==='rub')longPress.current=window.setTimeout(()=>rub(g),260)
    }
    function rub(g:Grip){
        if(g!==hand.current||g.held)return
        g.held=true
        // A long press has a lease so a lost release cannot trap the other phone.
        const renew=()=>{
            if(hand.current!==g)return
            act({type:'pet',index:g.pet})
            keep.current=window.setTimeout(renew,3500)
        }
        renew();report()
    }
    function move(e:PointerEvent<HTMLDivElement>){
        const g=hand.current
        if(!g||g.id!==e.pointerId)return
        const p=point(e)
        g.moved ||=dist(g.start,p)>6
        g.last=p
        if(!g.moved)return
        if(g.kind==='rub')rub(g)
        if(g.kind==='ball'||g.kind==='cookie'){
            dragTo({x:p.x,y:p.y,kind:g.kind})
            g.samples.push(p)
            if(g.samples.length>35)g.samples.shift()
        }
        if(p.t-g.sent<65)return
        g.sent=p.t
        if(g.kind==='floor')act({type:'walk',x:p.x,y:p.y})
        if(g.kind==='aim')act({type:'aim',x:p.x})
    }
    function end(e:PointerEvent<HTMLDivElement>){
        const g=hand.current
        if(!g||g.id!==e.pointerId)return
        if(e.type!=='pointerup'||locked){cancel();return}
        move(e)
        const p=point(e)
        clear()
        if(g.kind==='rub'){
            if(g.held)act({type:'release',index:g.pet});else act({type:tapPet(seat,g.pet)})
        }else if(g.kind==='ball'){
            const prior=g.samples.find(q=>q.t>=p.t-125)??g.start
            const dt=Math.max(36,p.t-prior.t)/1000
            toss(p,(p.x-prior.x)/dt,(p.y-prior.y)/dt,!g.moved)
        }else if(g.kind==='aim'){
            act({type:'aim',x:p.x})
        }else if(g.kind==='cookie'&&food){
            if(g.moved&&dist(p,{x:pet.x,y:pet.y-44})>113){setMiss(true);return}
            feed(g.moved?p:{x:78,y:625},food)
        }
    }
    function keys(e:KeyboardEvent<HTMLDivElement>){
        if(locked||(e.target as Element).closest('[data-sky]'))return
        if(e.key==='Escape'&&s.ball&&player){e.preventDefault();act({type:'leave',round:s.ball.round});return}
        const delta=({ArrowRight:[1,0],ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowDown:[0,1]} as Record<string,number[]>)[e.key]
        if(!delta)return
        e.preventDefault()
        if(player&&s.ball&&s.combo<10)willing(s.ball.round)
        if(player)act({type:'aim',x:pet.x+delta[0]*48})
        else act({type:'walk',x:pet.x+delta[0]*78,y:pet.y+delta[1]*64})
    }
    return {drag,miss,player,toss:()=>toss(toy,0,0,true),events:{onPointerDown:begin,onPointerMove:move,
        onPointerUp:end,onPointerCancel:end,onLostPointerCapture:end,onKeyDown:keys}}
}
