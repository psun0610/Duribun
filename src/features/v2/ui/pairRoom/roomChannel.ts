import type { RealtimeChannel } from '@supabase/supabase-js'
import {createBrowserSupabaseClient} from '@/lib/supabase/browser'
import type {Command, Snapshot} from './roomEngine'

type Link={host:boolean;peer:string;duplicate:boolean}
type Device={device:string;seat:number;scene:number;entered:number;stableSeat?:boolean}
type Callbacks={
    stale:()=>void
    link:(link:Link)=>void
    command:(cmd:Command)=>void
    frame:(s:Snapshot,outside:boolean)=>void
    sync:()=>void
}
const uuid=(id:unknown):id is string=>typeof id==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
const rec=(o:unknown):o is Record<string,unknown>=>!!o&&typeof o==='object'
const number=(n:unknown,limit=100000)=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=limit
const point=(p:unknown):boolean=>rec(p)&&number(p.x,900)&&number(p.y,900)
const seat=(x:unknown)=>x===0||x===1
const pair=(a:unknown):a is unknown[]=>Array.isArray(a)&&a.length===2
const includes=(s:unknown,options:string[])=>typeof s==='string'&&options.includes(s)
export function isCommand(c:unknown):c is Command{
    if(!rec(c))return false
    switch(c.type){
        case 'throw':return uuid(c.round)&&point(c)&&number(c.vx)&&number(c.vy)&&typeof c.tap==='boolean'
        case 'walk':return point(c)
        case 'feed':return point(c)&&includes(c.meal,['cookie','milk','special'])
        case 'aim':return number(c.x,900)
        case 'leave':case 'join':return uuid(c.round)
        default:return includes(c.type,['hold','pet','release','hug','invite','accept','cancel','wave'])
    }
}
export function isFrame(s:unknown):s is Snapshot{
    if(!rec(s)||!pair(s.pets)||!pair(s.snacks)||!pair(s.prints))return false
    const trip=s.trip,b=s.ball
    return typeof s.twoHands==='boolean'&&typeof s.resting==='boolean'&&typeof s.watching==='boolean'
        &&s.pets.every(p=>rec(p)&&point(p)&&number(p.jump,100)&&number(p.beat)
            &&includes(p.face,['left','right'])&&includes(p.motion,['walk','happy','rub','sleep','jump','idle','eat']))
        &&s.prints.every(p=>rec(p)&&point(p)&&number(p.stamp))
        &&s.snacks.every(m=>m===null||rec(m)&&point(m.start)&&number(m.time)&&includes(m.kind,['cookie','milk','special']))
        &&(s.bond===null||includes(s.bond,['hug','kiss']))&&number(s.heart)
        &&(s.holder===-1||seat(s.holder))&&point(s.ballAt)&&rec(s.ballAt)&&number(s.ballAt.angle,10000000)
        &&(s.target===null||number(s.target,900))&&number(s.combo)&&Number.isInteger(s.combo)
        &&(b===null||rec(b)&&uuid(b.round)&&seat(b.owner)&&typeof b.joined==='boolean'&&typeof b.eligible==='boolean')
        &&(trip===null||rec(trip)&&seat(trip.first)&&pair(trip.from)&&trip.from.every(point)
          &&number(trip.duration,2000)&&includes(trip.phase,['approach','calling','waiting','joining','passing','returning']))
}

// A device in a different scene can invalidate a book, never take control of the room.
export const elect=(all:Device[],me:Device,confirmed=''):Link=>{
    const online=all.filter(p=>p.scene===me.scene&&uuid(p.device)&&seat(p.seat)&&Number.isSafeInteger(p.entered))
        .sort((a,b)=>a.entered-b.entered||(a.device<b.device?-1:1))
    const duplicate=online.find(p=>p.seat===me.seat)?.device!==me.device
    // During a reload either roster can still contain the outgoing socket. Only
    // consider a directed handshake if Presence confirms that peer in this scene.
    const peer=online.find(p=>p.seat!==me.seat&&p.device===confirmed&&p.stableSeat)??online.find(p=>p.seat!==me.seat)
    // Re-entering after a book or wardrobe can merge leave + join into a
    // single presence diff. Arrival times in the two rosters can then differ.
    // A seat is assigned once by the server. Only compare arrival times for
    // multiple devices of the same person or a peer on the previous protocol.
    const leader=me.stableSeat && peer?.stableSeat ? me.seat===0 : online[0]?.device===me.device
    return {host:!peer||duplicate||leader,peer:duplicate?'':peer?.device??'',duplicate}
}

const leaving=new Map<string,Promise<void>>()
export const roomChannel=(coupleId:string,selfId:string,seat:number,cb:Callbacks)=>{
    const topic='pair-room:'+coupleId.toLowerCase()
    let client:ReturnType<typeof createBrowserSupabaseClient>
    let socket:RealtimeChannel|undefined
    let timer:ReturnType<typeof setTimeout>|undefined
    let seq=0, seen=0, delay=700, online=false, closed=false
    const me:Device={seat,scene:-1,device:crypto.randomUUID(),entered:Date.now(),stableSeat:true}
    let link:Link={host:true,peer:'',duplicate:false}
    let confirmed=''
    let invite:{peer:string;until:number}|undefined
    const setLink=(next:Link)=>{
        if(next.peer===link.peer&&next.host===link.host&&next.duplicate===link.duplicate)return
        link=next;seen=0
        cb.link(next)
        if(next.peer)send('sync')
        if(next.peer && invite && invite.peer!==next.peer){
            const pending=invite
            invite=undefined
            if(!next.host && performance.now()<pending.until)send('command',{type:'invite'})
        }
    }
    const send=(kind:'books'|'sync'|'command'|'frame',body?:unknown,outside?:boolean)=>{
        if(!online||!socket||closed||(!link.peer&&kind!=='books'))return
        const payload={kind,body,outside,scene:me.scene,seq:++seq,from:me.device,to:link.peer}
        void socket.send({type:'broadcast',event:'room',payload}).catch(()=>{})
    }
    const leave=()=>{
        online=false
        confirmed=''
        invite=undefined
        const prior=socket
        socket=undefined
        if(!prior)return
        const removal=client.removeChannel(prior).then(status=>{
            if(status!=='ok')prior.teardown()
        },()=>prior.teardown()).finally(()=>{if(leaving.get(topic)===removal)leaving.delete(topic)})
        leaving.set(topic,removal)
    }
    const retry=()=>{
        if(closed||timer)return
        leave()
        setLink({host:true,peer:'',duplicate:false})
        timer=setTimeout(()=>{timer=undefined;void connect()},delay)
        delay=Math.min(delay*2,16000)
    }
    const track=()=>{
        if(!online||!socket)return
        const current=socket
        const result=me.scene===-1?current.untrack():current.track({...me})
        void result.then(outcome=>{if(outcome!=='ok'&&current===socket)retry()},()=>{if(current===socket)retry()})
    }
    async function connect(){
        try{
            await leaving.get(topic)
            if(closed)return
            client=createBrowserSupabaseClient()
            const {data:{session}}=await client.auth.getSession()
            if(closed||!session||session.user.id!==selfId)return
            await client.realtime.setAuth()
            if(closed)return
            me.device=crypto.randomUUID()
            me.entered=Date.now()
            const channel=client.channel(topic,{config:{private:true,presence:{key:me.device}}})
            socket=channel
            const reconcile=()=>{
                if(channel!==socket||me.scene<0)return
                const roster=Object.values(channel.presenceState<Device>()).flat()
                if(roster.some(p=>p.device===me.device&&p.scene===me.scene))setLink(elect(roster,me,confirmed))
            }
            channel.on('presence',{event:'sync'},reconcile).on('broadcast',{event:'room'},({payload:p})=>{
                if(channel!==socket||!rec(p))return
                if(p.kind==='books'){cb.stale();return}
                if(me.scene<0||p.scene!==me.scene||p.to!==me.device||!uuid(p.from)||typeof p.seq!=='number'
                    ||!Number.isSafeInteger(p.seq)||p.seq<=0)return
                if(p.kind==='sync'&&p.from!==link.peer){
                    confirmed=p.from
                    reconcile()
                }
                if(!link.peer||p.from!==link.peer||p.seq<=seen)return
                seen=p.seq
                if(link.host){
                    if(p.kind==='sync')cb.sync()
                    if(p.kind==='command'&&isCommand(p.body))cb.command(p.body)
                }else if(p.kind==='frame'&&isFrame(p.body)){
                    if(p.body.trip)invite=undefined
                    cb.frame(p.body,p.outside===true)
                }
            }).subscribe(status=>{
                if(socket!==channel)return
                if(status!=='SUBSCRIBED')return retry()
                online=true;delay=700;cb.stale()
                if(me.scene!==-1)track()
            })
        }catch{retry()}
    }
    void connect()
    return {
        scene:(scene:number)=>{
            if(scene===me.scene)return
            confirmed=''
            invite=undefined
            setLink({host:true,peer:'',duplicate:false})
            me.scene=scene;track()
        },
        command:(c:Command)=>{
            // Only a still-unconfirmed invitation can cross one device handover.
            // Never replay touch, care, ball or reward actions.
            if(c.type==='invite'&&link.peer)invite={peer:link.peer,until:performance.now()+3000}
            else if(c.type==='cancel')invite=undefined
            send('command',c)
        },
        frame:(s:Snapshot,outside:boolean)=>send('frame',s,outside),
        notify:()=>send('books'),
        sync:()=>send('sync'),
        close:()=>{closed=true;clearTimeout(timer);leave()},
    }
}
