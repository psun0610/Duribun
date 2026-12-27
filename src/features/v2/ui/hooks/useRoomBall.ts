import {useCallback,useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import type {DailyCare, RecordCare} from '../types/careRoom.types'
import {earnedCombo} from '../utils/careRoom.utils'
import {clamp,reduceMotion,type useRoomWalk} from './useRoomWalk'
import { makePlayer } from '../pet/ballPose'

type Walk=ReturnType<typeof useRoomWalk>
type Score={count:number;paid:boolean;key:number}

// The original ball and the same pet stay in the room throughout the rally.
export const useRoomBall = (walk:Walk,care:DailyCare,record:RecordCare) => {
    const [active,setActive]=useState(false)
    const [score,setScore]=useState<Score>({count:0,paid:false,key:0})
    const toy=useRef<HTMLButtonElement>(null)
    const landing=useRef<HTMLSpanElement>(null)
    const finger=useRef<{id:number;offset:number}|null>(null)
    const running=useRef(false)
    const {pet,stop:freeze}=walk
    const goal=useRef(0)
    const rewarded=earnedCombo(care.day)
    const round=useRef<{roundId:string; ready:Promise<boolean>} | null>(null)
    const claimed=useRef(rewarded)
    useLayoutEffect(()=>{claimed.current=rewarded},[rewarded])
    const stop=useCallback(()=>{
        if(!running.current)return
        running.current=false;finger.current=null
        setActive(false);freeze()
    },[freeze])
    const start=()=>{
        if (running.current) return
        freeze()
        const roundId=crypto.randomUUID()
        round.current={roundId,ready:record('play',{roundId})}
        running.current=true
        setScore({count:0,paid:false,key:0})
        setActive(true)
    }
    const down=(event:PointerEvent<HTMLButtonElement>)=>{
        if(!event.isPrimary||event.button!==0||!pet.current)return
        event.preventDefault()
        const node=pet.current
        const field=node.parentElement!,bounds=field.getBoundingClientRect()
        freeze()
        event.currentTarget.setPointerCapture(event.pointerId)
        // The transparent edge of the pet's square can cover the landing ring.
        // Prefer the visible target there, preserving the grip offset for drags.
        const spot=landing.current?.getBoundingClientRect()
        const x=event.clientX-bounds.left
        const hit=spot && event.clientX>=spot.left && event.clientX<=spot.right &&
            event.clientY>=spot.top && event.clientY<=spot.bottom
        const destination=hit ? spot.left+spot.width/2-bounds.left :
            event.currentTarget===node ? node.offsetLeft : x
        finger.current={id:event.pointerId,offset:x-destination}
        goal.current=destination
    }
    const drag=(event:PointerEvent<HTMLButtonElement>)=>{
        const activeFinger=finger.current
        const node=pet.current
        if(!activeFinger||event.pointerId!==activeFinger.id||!node)return
        goal.current=event.clientX-activeFinger.offset-node.parentElement!.getBoundingClientRect().left
    }
    const release=(e:PointerEvent<HTMLButtonElement>)=>{if(e.pointerId===finger.current?.id)finger.current=null}
    const events={onPointerDown:down,onPointerMove:drag,onPointerCancel:release,onPointerUp:release,onLostPointerCapture:release}
    useLayoutEffect(()=>{
        const attempt=round.current
        if(!active || !attempt)return
        const reward=async()=>{
            if (!await attempt.ready || claimed.current) return
            const saved=await record('catch',{roundId:attempt.roundId,combo:5})
            if (saved && running.current && round.current===attempt) {
                setScore(prev=>({...prev,paid:true}))
            }
        }
        const ball=toy.current!,node=pet.current!,field=node.parentElement!,spot=landing.current!
        const slow=reduceMotion()
        let raf=0,elapsed=0,n=0,previous=performance.now(),spin=0,falling=false
        let fx=0,fy=0,tx=0,ty=0
        const player=makePlayer(node,slow)
        const width=field.clientWidth,h=field.clientHeight
        const edge=node.clientWidth*.41-field.getBoundingClientRect().left
        const radius=node.clientWidth*.313+ball.clientWidth*.42
        let x=node.offsetLeft,y=node.offsetTop,speed=0
        let airborne=false,landingTime=Infinity,committed=false,contactHold=0
        const bodyX=()=>x/width
        const bodyY=()=>y/h
        const head=()=>bodyY()-(player.height+ball.clientWidth*.435)/h
        goal.current=x
        player.pose(0,16,0,0,false)
        const restX=()=>(ball.offsetLeft+ball.offsetWidth*.5)/field.clientWidth
        const restY=()=>(ball.offsetTop+ball.offsetHeight*.5)/field.clientHeight
        const aim=(from:number,first=false)=>{
            const limit=(node.offsetWidth*.41-field.getBoundingClientRect().left)/field.clientWidth
            const travel=(first ? .265:.24+Math.random()*.22)
            const side=first?(from<.48?1:-1):(from<=.32?1:from>=.68?-1:Math.random()<.5?-1:1)
            return clamp(from+side*travel,Math.max(limit,.165),Math.min(.835,1-limit))
        }
        const toss=(first=false)=>{
            fx=first?restX():tx;fy=first?restY():ty
            tx=aim(first?bodyX():fx,first);ty=head()
            elapsed=0;committed=false;airborne=false
            spot.style.left=100*tx+'%'
            spot.style.top=100*Math.min(bodyY(),.675)+'%'
        }
        const draw=(x:number,y:number)=>{
            ball.style.transform='translate3d('+((x-restX())*field.clientWidth)+'px,'+((y-restY())*field.clientHeight)+'px,0) rotate('+(slow?0:spin)+'deg)'
        }
        const frame=(now:number)=>{
            if(!running.current)return
            let dt=clamp(now-previous,1,56);previous=now
            if(document.hidden){raf=requestAnimationFrame(frame);return}
            if(contactHold>0){
                const held=Math.min(dt,contactHold)
                contactHold-=held;dt-=held
                if(dt<1){raf=requestAnimationFrame(frame);return}
            }
            elapsed+=dt
            const duration=falling?810:(n===0?1770:Math.max(920,1540-n*52))*(slow?1.3:1)
            const t=Math.min(1,elapsed/duration)
            const left=Math.max(0,duration-elapsed)
            landingTime+=dt
            // Finish the last short step under a reachable ball. The next move
            // can already be queued while the paws are off the ground.
            if(!falling&&!committed&&left<=235&&left>=72&&Math.abs(tx*width-x)<=radius){
                committed=true
                goal.current=tx*width
            }
            const target=clamp(committed?tx*width:goal.current,edge,width-edge)
            const dx=target-x
            const last=x
            if(!airborne && landingTime>=165){
                const limit=Math.max(width*.00076,Math.abs(dx)/720)
                const desired=clamp(dx/64,-limit,limit)
                speed+=(desired-speed)*(1-Math.exp(-dt/32))
                if(slow || Math.abs(dx)<.75 || (Math.abs(dx)<=Math.abs(speed*dt)&&dx*speed>=0)){
                    x=target;speed=0
                }else x=clamp(x+speed*dt,edge,width-edge)
                if(y/h>.675 && (x/width<.49||x/width>.65))y=Math.max(.67*h,y-dt*h*.0007)
            }
            if(committed && left<=144 && Math.abs(dx)<radius*.8){airborne=true;speed=0}
            node.style.left=100*bodyX()+'%'
            node.style.top=100*bodyY()+'%'
            const spring=airborne ? Math.max(0,1-(left/144)**2) : Math.max(0,1-(landingTime/175)**2)
            const bend=committed&&left>144 ? Math.sin((235-left)/91*Math.PI) :
                landingTime>175&&landingTime<310 ? Math.sin((landingTime-175)/135*Math.PI) : 0
            player.pose(x-last,dt,slow?0:spring,bend,committed&&t===1)
            spin+=dt*(tx-fx)*.44
            if(falling){
                const progress=1-(1-t)**1.8
                const drop=Math.min(1,t/.38)
                const rebound=t<.38?0:Math.abs(Math.sin((t-.38)/.62*2*Math.PI))*.082*(1-t)/.62
                draw(fx+(restX()-fx)*progress,fy+(restY()-fy)*drop*drop-rebound)
                if(t===1){stop();return}
            }else{
                ty=head()
                // Allow clearance under the header and the single-line combo readout.
                const limit=field.clientHeight<=520?60:103
                const clearance=(limit+ball.clientWidth*.5)/field.clientHeight
                const top=Math.min(ty,fy)
                const peak=Math.min(top-.028,Math.max(clearance,top-.295))
                const height=(Math.sqrt(Math.max(0,fy-peak))+Math.sqrt(Math.max(0,ty-peak)))**2
                const align=airborne ? spring*spring : 0
                const hitX=(x+player.offset())/width
                const finish=tx+(hitX-tx)*align
                draw(fx+(finish-fx)*t,fy+(ty-fy)*t-height*t*(1-t))
                spot.style.opacity=String(.78+.22*t)
                if(t===1){
                    if(!airborne){
                        falling=true;fx=tx;fy=ty;elapsed=0;spot.style.opacity='0'
                    }else{
                        n++
                        tx=hitX;landingTime=0;contactHold=slow?0:38
                        setScore(prev=>({count:n,paid:prev.paid,key:prev.key+1}))
                        if (n===5) void reward()
                        toss()
                    }
                }
            }
            raf=requestAnimationFrame(frame)
        }
        const key=(e:KeyboardEvent)=>{
            if(e.key==='Escape'){stop();return}
            if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return
            e.preventDefault()
            goal.current=clamp(goal.current+(e.key==='ArrowLeft'?-.085:.085)*width,edge,width-edge)
        }
        toss(true)
        raf=requestAnimationFrame(frame)
        window.addEventListener('keydown',key)
        window.addEventListener('resize',stop)
        const motion=matchMedia('(prefers-reduced-motion: reduce)')
        motion.addEventListener('change',stop)
        return ()=>{
            cancelAnimationFrame(raf);window.removeEventListener('keydown',key);window.removeEventListener('resize',stop)
            motion.removeEventListener('change',stop)
            ball.style.transform='';player.clear()
        }
    },[active,pet,record,stop])
    return {active,start,stop,events,toy,landing,score:{...score,paid:score.paid || (rewarded && score.count>=5)}}
}
