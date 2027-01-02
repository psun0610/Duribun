import { roomMotion } from '@/components/ui/motion'
import {Trail,affection} from './companion'
import {launch} from './flight'
import type {BuddyMotion} from './Buddy'

// The same portrait coordinates on either phone. Only the elected device simulates collisions.
export const W=390, H=844, SIZE=90
export type Dot={x:number,y:number}
export type Input=Dot & {t:number}
export type Action='ball'|'cookie'|'floor'|'rub'
export const tapPet=(seat:number,target:number)=>seat===target?'wave':'hug'
type Hand={action:'rub'|'ball'; until:number}
type Meal='cookie'|'milk'|'special'
type Actor=Dot & {face:'left'|'right', motion:BuddyMotion, goal?:Dot, resume:number, jump:number, until:number, beat:number}
type Snack={start:Dot;time:number;bitten:boolean;kind:Meal}
const actor=(i:number):Actor=>({x:i?266:124,y:i?531:513,jump:0,face:i?'left':'right',motion:'idle',resume:0,until:0,beat:0})
export const tray={x:W*.2,y:H*.74}, toy={x:W*.84,y:H*.73}
const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(n,a))
export const dist=(p:Dot,q:Dot)=>Math.hypot(q.x-p.x,q.y-p.y)
const floor=(p:Dot)=>({x:clamp(p.x,42,W-42),y:clamp(p.y,410,735)})
const offset=(p:Dot)=>floor({x:p.x+(p.x>W/2?-86:86),y:p.y+18})
const point=()=>({x:0,y:0,stamp:0})
export type Trip={phase:'approach'|'calling'|'waiting'|'joining'|'passing'|'returning';first:number;from:Dot[];duration:number}
export type Command=
 | {type:'walk'; x:number; y:number}
 | {type:'aim'; x:number}
 | {type:'feed'; x:number; y:number; meal:Meal}
 | {type:'throw'; x:number; y:number; vx:number; vy:number; tap:boolean; round:string}
 | {type:'join'|'leave';round:string}
 | {type:'pet'|'release';index?:number}
 | {type:'hug'|'hold'|'invite'|'accept'|'cancel'|'watch'|'finish'|'wave'}

export class Together {
 both=false
 reduced=false
 river=false
 resting=false
 watching=false
 trip:Trip|null=null
 private phaseEnd=0
 private idleAt=2600
 pets=[actor(0),actor(1)]
 hands:(Hand|null)[]=[null,null]
 prints=[point(),point()]
 snacks:(Snack|null)[]=[null,null]
 ball:{owner:number,flight:ReturnType<typeof launch>,time:number,count:number,joined:boolean,eligible:boolean,round:string}|null=null
 ballAt={...toy,angle:0}
 target:number|null=null
 combo=0
 clock=0; stamp=0; prev=0
 heart=0; twoHands=false
 trail?:Trail
 bond?:'kiss'|'hug'
 contact=0
 get holder(){return this.ball?.owner??this.hands.findIndex(h=>h?.action==='ball')}
 interrupt(){
   if(!this.trail&&!this.bond)return
   this.trail=undefined;this.bond=undefined;this.contact=0
   this.pets.forEach((a,k)=>{if(!this.locked(k))this.resetMood(k)})
 }
 playing(i:number){return this.ball&&(this.ball.owner===i||this.ball.joined)}
 locked(i:number){return !!this.snacks[i]||this.playing(i)}
 join(i:number){
   if(!this.ball||this.target===null||this.locked(i)||this.hands[i])return
   this.resetMood(i)
   if(!this.ball.joined)this.ball.eligible=this.combo<10
   this.ball.joined=true
   this.ball.flight.join(this.pets[i].x,this.pets[i].y)
 }
 aim(i:number,x:number){if(this.ball&&this.playing(i))this.ball.flight.aim(x,this.ball.owner===i?0:1)}
 leaveGame(i:number){
   if(!this.ball)return
   if(this.ball.owner===i){this.stop(i);return}
   this.ball.flight.leave();this.ball.joined=false;this.resetMood(i)
 }
 resetMood(i:number){
   const a=this.pets[i]
   a.goal=undefined;a.motion='idle';a.until=0;a.jump=0
 }
 happy(i:number,ms=950){
   if(this.locked(i)||this.hands[i])return
   this.resetMood(i)
   const a=this.pets[i];a.motion='happy';a.until=this.clock+ms;a.beat=++this.stamp
 }
 walkPoint(p:Dot){
   const q=floor(p)
   if(this.river)return q
   // Feet stay on the floor above the table and clear of the wardrobe.
   const nearest=q.x>W*.69?H*.595:H*.50
   return {x:q.x,y:clamp(q.y,nearest,H*.68)}
 }
 go(i:number,p:Dot,delay=0){
   if(this.locked(i))return
   const a=this.pets[i]
   a.goal=this.walkPoint(p);a.until=0;a.resume=this.clock+delay
   if(delay)a.motion='idle'
 }
 lead(i:number,p:Dot,mark=true){
   const q=this.walkPoint(p)
   if(this.locked(i))return
   const follow=!this.river&&!this.locked(1-i)&&!this.hands[1-i]
   if(this.bond||this.trail&&(!follow||this.trail.lead!==i))this.interrupt()
   if(follow&&!this.trail){
     this.trail=new Trail(i,this.pets[i],SIZE*.86)
     this.resetMood(1-i)
   }
   this.go(i,q)
   if(mark)this.prints[i]={...q,stamp:++this.stamp}
   if(this.river&&!this.both)this.go(1-i,offset(q),210)
 }
 greet(){
   if(this.holder>=0||this.snacks.some(Boolean)||this.hands.some(Boolean))return
   this.interrupt()
   this.bond=affection()
   const [a,b]=this.pets,sign=a.x<b.x?1:-1
   const x=clamp((a.x+b.x)/2,90,W-90),dx=sign*(this.bond==='kiss'?39:31)
   const y=this.walkPoint({x:x+Math.abs(dx),y:(a.y+b.y)/2}).y
   this.go(0,{x:x-dx,y});this.go(1,{x:x+dx,y})
 }
 stop(i:number){
   if(this.ball?.owner!==i)return
   if(this.ball.joined)this.resetMood(1-i)
   this.combo=0;this.target=null;this.ball=null;this.ballAt={...toy,angle:0};this.resetMood(i)
 }
 release(i:number){
   if(this.hands[i]?.action==='ball'&&!this.ball)this.ballAt={...toy,angle:0}
   if(this.hands[i]?.action==='rub')this.resetMood(i)
   this.hands[i]=null
 }
 disconnect(i:number){
   this.release(i);this.leaveGame(i)
   this.both=false
   if(this.trip&&['calling','waiting'].includes(this.trip.phase))this.trip=null
 }
 reset(){
   this.interrupt()
   this.release(0);this.release(1)
   if(this.ball)this.stop(this.ball.owner)
   this.pets.forEach((_,i)=>this.resetMood(i))
   this.trip=null
   this.watching=false
   this.prev=0
   this.snacks=[null,null]
   this.twoHands=false
 }
 rest(value:boolean){
   if(this.resting===value)return
   this.reset();this.resting=value
   if(value)this.pets.forEach((p,i)=>{p.x=i?225:165;p.y=H*.62;p.motion='sleep';p.face=i?'left':'right'})
 }
 travel(phase:Trip['phase'],first:number,duration:number){
   const from=this.trip?.from??this.pets.map(a=>({x:a.x*100/W,y:a.y*100/H}))
   this.trip={phase,from,first,duration:this.reduced?1:duration}
   this.phaseEnd=this.clock+this.trip.duration
 }
 act(i:number,c:Command){
   this.idleAt=this.clock+3800
   if(this.trip){
     if(this.trip.phase==='waiting'){
       if(c.type==='cancel')this.travel('returning',this.trip.first,roomMotion.cancel)
       if(c.type==='accept'&&i!==this.trip.first)this.travel('joining',this.trip.first,roomMotion.join)
     }
     return
   }
   if(this.resting)return
   if(!this.both&&(c.type==='pet'||c.type==='release')&&(c.index===0||c.index===1))i=c.index
   if(c.type==='release'){this.release(i);return}
   if(c.type==='leave'&&this.ball?.round===c.round&&this.playing(i)){this.stop(this.ball.owner);return}
   if(c.type==='aim'){this.aim(i,c.x);return}
   if(c.type==='join'&&this.ball?.round===c.round&&this.both){this.join(i);return}
   if(this.locked(i))return
   if(c.type==='invite'&&!this.river&&!this.ball&&!this.snacks.some(Boolean)&&!this.hands.some(Boolean)){
     this.reset()
     this.travel(this.both?'calling':'approach',i,roomMotion.approach)
     return
   }
   if(c.type==='watch'&&this.river&&!this.both&&!this.ball&&!this.snacks.some(Boolean)){
     this.interrupt()
     this.watching=true
     this.go(0,{x:160,y:H*.63});this.go(1,{x:230,y:H*.63})
     return
   }
   if(c.type==='finish'){this.watching=false;return}
   this.watching=false
   if(c.type==='wave'){this.interrupt();this.happy(i);return}
   if(c.type==='walk'){this.lead(i,c);return}
   if(c.type==='hug'){this.greet();return}
   if(c.type==='feed'){
     this.interrupt();this.resetMood(i)
     this.snacks[i]={time:this.clock,start:{x:c.x,y:c.y},kind:c.meal,bitten:false}
     return
   }
   if(c.type==='pet'){
     this.interrupt();this.resetMood(i)
     this.hands[i]={action:'rub',until:this.clock+5500}
     this.pets[i].motion='rub'
     return
   }
   if(c.type==='hold'&&this.holder<0){
     this.interrupt();this.resetMood(i)
     this.hands[i]={action:'ball',until:this.clock+5500}
     this.ballAt={...toy,y:toy.y-10,angle:-.18}
     return
   }
   if(c.type==='throw'&&!this.ball&&(this.holder<0||this.holder===i)){
     this.interrupt();this.release(i);this.resetMood(i)
     const a=this.pets[i]
     const flight=launch({...c,w:W,h:H,size:SIZE,petX:a.x,petY:a.y})
     this.ball={owner:i,time:this.clock,flight,count:0,joined:false,eligible:false,round:c.round}
   }
 }
 snapshot(){
   return {
     pets:this.pets.map(({x,y,jump,face,motion,beat})=>({x,y,jump,face,motion,beat})),
     bond:this.contact?this.bond??null:null,heart:this.heart,twoHands:this.twoHands,
     prints:this.prints.map(p=>({...p})), ballAt:{...this.ballAt}, target:this.target,
     ball:this.ball?{owner:this.ball.owner,round:this.ball.round,joined:this.ball.joined,eligible:this.ball.eligible}:null,
     holder:this.holder, combo:this.combo, watching:this.watching,trip:this.trip,resting:this.resting,
     snacks:this.snacks.map(s=>s?{start:s.start,time:this.clock-s.time,kind:s.kind}:null)
   }
 }
 tick(now:number){
   const dt=this.prev?Math.max(0,Math.min((now-this.prev)/1000,.12)):0
   this.prev=now;this.clock+=dt*1000
   if(this.trip){
     if(this.clock<this.phaseEnd)return false
     const {phase,first}=this.trip
     if(phase==='waiting')return false
     if(phase==='calling')this.travel('waiting',first,0)
     else if(phase==='passing'){this.trip=null;this.river=true}
     else if(phase==='returning')this.trip=null
     else this.travel('passing',first,roomMotion.pass)
     return true
   }
   if(this.resting)return false
   let changed=false
   for(let i=0;i<2;i++){
     if((this.hands[i]?.until??Infinity)<=this.clock){this.release(i);changed=true}
   }
   if(!this.reduced&&!this.both&&!this.ball&&!this.watching&&this.clock>this.idleAt&&!this.bond&&!this.trail&&
     !this.hands.some(Boolean)&&!this.snacks.some(Boolean)&&this.pets.every(a=>!a.goal)){
       this.idleAt=this.clock+4400
       this.lead(this.stamp++%2,{x:60+270*Math.random(),y:H*(.52+.14*Math.random())},false)
   }
   for(let i=0;i<2;i++){
     const a=this.pets[i],s=this.snacks[i]
     if(s){
       changed=true
       const time=this.clock-s.time
       if(!s.bitten&&time>=590){
         s.bitten=true;a.motion='eat'
       }
       if(time>2930){this.snacks[i]=null;this.happy(i,650)}
     }else if(this.ball?.owner===i){
       changed=true
       const f=this.ball,t=f.flight.sample((this.clock-f.time)/1000)
       a.x=t.px;a.y=t.py;a.motion=t.pose;a.jump=t.jump;a.face=t.face
       if(t.guest){
         const b=this.pets[1-i],g=t.guest
         b.x=g.px;b.y=g.py;b.motion=g.pose;b.jump=g.jump;b.face=g.face
       }
       this.ballAt={x:t.x,y:t.y,angle:t.angle}
       this.target=t.missed?null:t.targetX
       if(t.hits>f.count){
         f.count=t.hits;this.combo=t.hits
       }
       // In the same scene the second player joins as soon as both hands are free.
       if(this.both&&!f.joined&&this.target!==null)this.join(1-i)
       if(t.done){
         this.stop(i)
         if(f.count)this.happy(i,500)
       }
     }else if(this.playing(i)){continue
     }else if(a.goal&&this.clock>=a.resume){
       changed=true
       const l=dist(a,a.goal),step=dt*Math.min(275,98+l*1.45)
       if(l<=Math.max(step,1)){
         a.x=a.goal.x;a.y=a.goal.y;this.resetMood(i)
       }else{
         if(Math.abs(a.goal.x-a.x)>3)a.face=a.goal.x<a.x?'left':'right'
         a.motion='walk';a.x+=(a.goal.x-a.x)*step/l;a.y+=(a.goal.y-a.y)*step/l
       }
     }else if(a.until&&this.clock>=a.until){this.resetMood(i);changed=true}
   }
   const [a,b]=this.pets
   const rub=this.hands.every(g=>g?.action==='rub')
   if(rub!==this.twoHands){this.twoHands=rub;changed=true;if(rub)this.heart=++this.stamp}
   if(this.trail){
     const j=1-this.trail.lead,o=this.pets[j],l=this.pets[1-j]
     const p=this.trail.step(l,o,dt,!!l.goal)
     if(p.moving&&p.x!=null&&p.y!=null){
       if(Math.abs(p.x-o.x)>.1)o.face=p.x>o.x?'right':'left'
       const next=this.walkPoint({x:p.x,y:p.y});o.x=next.x;o.y=next.y;o.motion='walk'
     }else o.motion='idle'
     if(p.done){this.resetMood(j);this.trail=undefined}
     changed=true
   }
   if(this.bond&&!a.goal&&!b.goal){
     if(!this.contact){
       a.face=a.x<b.x?'right':'left';b.face=a.x<b.x?'left':'right'
       this.contact=this.clock+(this.bond==='kiss'?1280:1750)
       a.motion=b.motion='happy';this.heart=++this.stamp;changed=true
     }else if(this.clock>=this.contact){this.interrupt();changed=true}
   }
   return changed
 }
}


export type Snapshot=ReturnType<Together['snapshot']>
export const reachesTen=(frame:Pick<Snapshot,'ball'|'combo'>,celebrated:string)=>
    frame.combo===10&&!!frame.ball&&frame.ball.round!==celebrated
