import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Together,type Command,type Snapshot} from './roomEngine'
import {roomChannel} from './roomChannel'

type Scene={
    coupleId:string
    selfId:string
    seat:number
    active:boolean
    paused:boolean
    leaving:boolean
    asleep:boolean
    onOutside:(value:boolean)=>void
    outside:boolean
    onFrame:(s:Snapshot)=>void
}
const start=()=>new Together().snapshot()
const initialLink={host:true,peer:'',duplicate:false}
const stopScene=()=>{}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function smooth(a:Snapshot,b:Snapshot,t:number):Snapshot{
    const ball=a.ball&&b.ball&&a.ball.round===b.ball.round
    return {...b,
        ballAt:ball?{x:mix(a.ballAt.x,b.ballAt.x,t),y:mix(a.ballAt.y,b.ballAt.y,t),angle:mix(a.ballAt.angle,b.ballAt.angle,t)}:b.ballAt,
        pets:b.pets.map((p,i)=>({...p,x:mix(a.pets[i].x,p.x,t),y:mix(a.pets[i].y,p.y,t),jump:mix(a.pets[i].jump,p.jump,t)})),
    }
}
export function useScene(options:Scene){
    const {coupleId,selfId,seat,active,outside,paused,leaving,asleep}=options
    const [frame,paint]=useState(start)
    const [link,role]=useState(initialLink)
    const [stale,bump]=useState(0)
    const [hidden,hide]=useState(false)
    const [reduced,reduce]=useState(false)
    const current=useRef(options)
    const socket=useRef<ReturnType<typeof roomChannel>|null>(null)
    const input=useRef<(c:Command)=>void>(stopScene)
    const onSync=useRef(stopScene)
    const remote=useRef<(s:Snapshot,outside:boolean)=>void>(stopScene)
    const onAction=useRef<(c:Command)=>void>(stopScene)
    useLayoutEffect(()=>{current.current=options})
    useEffect(()=>{
        const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
        const changed=()=>reduce(motion.matches)
        const dim=()=>hide(document.hidden)
        changed();dim()
        motion.addEventListener('change',changed)
        document.addEventListener('visibilitychange',dim)
        return ()=>{
            motion.removeEventListener('change',changed)
            document.removeEventListener('visibilitychange',dim)
        }
    },[])
    useEffect(()=>{
        if(!active||!selfId||!coupleId||hidden)return
        const device=roomChannel(coupleId,selfId,seat,{
            stale:()=>bump(n=>n+1),
            link:role,
            command:c=>onAction.current(c),
            frame:(s,out)=>remote.current(s,out),
            sync:()=>onSync.current(),
        })
        socket.current=device
        return ()=>{
            role(initialLink)
            device.close()
            socket.current=null
        }
    },[coupleId,selfId,active,hidden,seat])
    const suspended=hidden||paused
    const view=!suspended?(outside?1:0):-1
    useEffect(()=>{
        const channel=socket.current
        if(!channel)return
        // A quick peek at a book must not spend two Presence writes or replace the
        // device mid-throw. Pause input immediately, withdraw only for a settled panel.
        if(view===-1&&!leaving&&!hidden){
            const timer=setTimeout(()=>channel.scene(-1),1000)
            return ()=>clearTimeout(timer)
        }
        channel.scene(view)
    },[view,active,coupleId,selfId,hidden,seat,leaving])

    const engine=useRef<Together|null>(null)
    useLayoutEffect(()=>{
        const s=new Together()
        s.river=outside
        s.rest(asleep&&!outside)
        engine.current=s
        return ()=>{engine.current=null}
    },[outside,coupleId,selfId,seat,asleep])
    useEffect(()=>{
        const sim=engine.current
        if(!sim||suspended)return
        const leader=link.host
        const peer=!!link.peer&&view!==-1
        sim.both=peer
        sim.reduced=reduced
        sim.prev=0
        if(!peer){
            sim.disconnect(1-seat)
            if(sim.watching)sim.watching=false
        }else if(!leader&&!sim.resting){
            sim.reset()
        }else if(leader&&!sim.resting){
            sim.watching=false
            if(!sim.ball&&!sim.trip&&!sim.bond)sim.happy(1-seat)
        }
        let raf=0,lastSent=-Infinity,lastPaint=0,force=true,dirty=true,finish=0
        let from=sim.snapshot(),to=from,latest=from,arrival=0,lastPeer=0
        let interval=90, lastQuery=0, retries=0, departed=false
        function display(s:Snapshot){
            latest=s
            current.current.onFrame(s)
            paint(s)
        }
        const send=()=>{
            if(leader&&peer){
                socket.current?.frame(sim.snapshot(),sim.river)
                lastSent=performance.now()
            }
            dirty=false
            force=false
        }
        const command=(actor:number,c:Command)=>{
            if(leader) {
                sim.act(actor,c)
                dirty=true
                if(c.type!=='aim'&&c.type!=='walk')force=true
            } else socket.current?.command(c)
        }
        if(peer&&!leader)socket.current?.sync()
        input.current=c=>command(seat,c)
        onAction.current=c=>{if(peer&&leader)command(1-seat,c)}
        // Answering a peer between input and paint must not consume local dirty state.
        onSync.current=()=>{if(leader&&peer)socket.current?.frame(sim.snapshot(),sim.river)}
        const exit=()=>{
            if(!departed&&!outside){
                departed=true
                current.current.onOutside(true)
            }
        }
        remote.current=(s,out)=>{
            if(leader||!peer)return
            // Only a transition frame changes scenes. Both picnic clients still share movement.
            if(out!==outside){
                if(out&&(latest.trip?.phase==='passing'||latest.trip?.phase==='joining'))exit()
                return
            }
            const now=performance.now()
            from=latest;to=s
            interval=lastPeer?Math.max(24,Math.min(now-lastPeer,150)):1
            lastPeer=arrival=now;retries=0
            if(s.trip?.phase==='passing'&&!finish)finish=now+s.trip.duration+200
            if(!s.trip)finish=0
            sim.pets.forEach((p,i)=>{p.x=s.pets[i].x;p.y=s.pets[i].y})
        }
        const tick=(now:number)=>{
            raf=requestAnimationFrame(tick)
            if(leader){
                // Catch up on slow devices in bounded steps without repeating the contact event.
                if(sim.prev>0&&now-sim.prev>160){
                    sim.prev=Math.max(sim.prev,now-650)
                    while(now-sim.prev>120)dirty=sim.tick(sim.prev+100)||dirty
                }
                const moving=sim.tick(now)
                if(moving)dirty=true
                if(force||dirty){
                    if(!force&&moving&&now-lastPaint<(sim.ball?16:32))return
                    display(sim.snapshot())
                    lastPaint=now
                    if(force||!moving||now-lastSent>=(sim.ball?80:132))send()
                }
                if(sim.river&&!outside){send();exit()}
                return
            }
            if(finish&&now>finish)exit()
            if(arrival){
                const ratio=Math.min(1,Math.max(0,(now-arrival)/interval))
                display(ratio===1||reduced?to:smooth(from,to,ratio))
                if(ratio===1)arrival=0
            }
            const demand=!lastPeer||!!to.ball||!!to.trip&&to.trip.phase!=='waiting'||to.pets.some(p=>p.motion==='walk'||p.motion==='rub'||p.motion==='eat')
            if(retries<3&&demand&&now-lastPeer>1400&&now-lastQuery>1500){
                retries++;lastQuery=now;socket.current?.sync()
            }
        }
        raf=requestAnimationFrame(tick)
        return ()=>{
            cancelAnimationFrame(raf)
            input.current=onAction.current=onSync.current=remote.current=stopScene
            sim.release(seat)
            if(current.current.paused||document.hidden){
                sim.reset()
                sim.resting=false
                sim.rest(current.current.asleep&&!sim.river)
            }
        }
    },[seat,link,suspended,outside,asleep,reduced,view,coupleId,selfId])
    const act=useCallback((c:Command)=>input.current(c),[])
    const notify=useCallback(()=>socket.current?.notify(),[])
    return {frame,stale,linked:!!link.peer&&view!==-1,duplicate:link.duplicate,
        act,notify}
}
