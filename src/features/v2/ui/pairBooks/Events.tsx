import { Button } from '@/components/ui/Button'
import {useState,useEffect,useRef,type CSSProperties} from 'react'
import {Heart} from 'lucide-react'
import {useHouse} from './hooks/house'
import {todayKst} from './utils/bookData'
import type {EventProps,Moment} from './types/books.types'
import {specialDay} from './utils/specialDay'

const colors=['#ff9b91','#fff9b9','#fffefa','#ffc56d','#a2f5db','#ff8eaf']
function Fireworks(){
 return <svg className="skyParty" viewBox="0 0 390 430" preserveAspectRatio="xMidYMid meet" aria-hidden>
   {[[97,166,71],[252,214,104],[189,107,69],[322,146,41],[120,250,92],[241,146,76],[83,129,61],[244,203,97]].map(([x,y,r],i)=>
     <g key={i} transform={'translate('+x+' '+y+')'} style={{'--t':i*.85+'s'} as CSSProperties}>
       <path className="fireTail" d={'M-6 '+(345-y)+'q13 -38 6 '+(y-345)} stroke="#fff1b0" fill="none" strokeWidth="2.8" strokeLinecap="round" pathLength="100"/>
       {Array.from({length:32},(_,n)=>{
          const a=n*Math.PI/16,d=r*(n%2?.65:.96),c=colors[(i+n%3)%6]
          return <g key={n} className="fireFly" style={{'--x':Math.cos(a)*d+'px','--y':Math.sin(a)*d+'px'} as CSSProperties}>
            <ellipse rx={n%2?2:3} ry={n%2?2:3} fill={c}/><circle r="6" opacity=".23" fill={c}/>
          </g>
       })}
     </g>)}
 </svg>
}
function Surprise({kind,name}:{kind:string;name:string}){
 const [lit,toggle]=useState(true)
 if(kind==='sky')return <Fireworks/>
 const cake=kind==='birthday'
 return <div className="cakeTime">
  <b>{cake?name+' 생일 축하해!':'우리의 기념일을 축하해!'}</b>
  <Button variant="neutral" onPointerDown={e=>e.stopPropagation()} aria-label={cake?'촛불 끄기':'꽃다발 펼치기'} onClick={()=>toggle(false)}>
    {cake?<svg viewBox="0 0 140 132" stroke="#9b543c" strokeLinejoin="round" strokeWidth="2.5" aria-hidden>
     <ellipse cx="70" cy="111" rx="64" ry="15" fill="#f7ffef"/>
     <path d="M19 67Q70 93 121 67V104C121 126 19 126 19 104Z" fill="#ffb2ac"/>
     <path d="M19 76Q20 92 34 84Q45 78 50 95Q57 105 66 91Q79 80 84 92Q92 104 104 86Q119 93 122 73V64H19Z" fill="#fff6d7"/>
     <ellipse cx="70" cy="65" rx="52" ry="17" fill="#fff8e9"/>
     <rect x="64" y="27" width="12" height="38" rx="3" fill="#9ce3cd"/>
     {[39,101].map(x=><g key={x}><circle cx={x} cy="57" r="11" fill="#ff7c79"/><path d={'M'+x+' 48q1-11 8-10'} fill="none" stroke="#669657" strokeWidth="4"/></g>)}
     {lit&&<path className="flame" d="M70 3C72 11 89 22 70 27C50 25 69 10 70 3Z" fill="#ffd54e" stroke="#f18e42"/>}
    </svg>:<svg viewBox="0 0 140 132" stroke="#b87652" strokeWidth="2" aria-hidden>
      <path d="M23 50L60 124L98 113L116 39Z" fill="#fff5cb"/>
      {[[49,49],[83,31],[94,66],[39,77],[62,61]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
       {[0,72,144,216,288].map(a=><ellipse key={a} transform={'rotate('+a+')'} cy="-12" rx="10" ry="13" fill={['#ffb4bd','#fff6cc','#ff9b92'][i%3]}/>)}<circle r="7" fill="#ffc458"/></g>)}
      <path d="M77 99Q27 81 47 111L75 101Q115 113 103 87Z" fill="#f57c97"/>
    </svg>}
    {!lit&&Array.from({length:12},(_,n)=><Heart key={n} className="petalBurst" style={{'--dx':Math.sin(n*2)*94+'px','--dy':-40-n*9+'px',animationDelay:n*.06+'s'} as CSSProperties}/>)}
  </Button>
 </div>
}

export function Events({outdoor,night,busy}:EventProps) {
 const {event,play,state,people,panel}=useHouse()
 const last=useRef('')
 const previous=useRef(false)
 const waiting=!!panel||busy
 const birthday=state.self?.birthMonthDay, other=state.partner?.birthMonthDay
 const start=state.pair?.startedOn
 useEffect(()=>{
   if(waiting)return
   const day=todayKst()
   const entry=outdoor&&!previous.current
   previous.current=outdoor
   if(last.current===day||event)return
   const selected=specialDay(day,birthday,other,start)
   const chosen:Moment|null=selected || (entry&&night&&Math.random()<.12?{kind:'sky',i:0}:null)
   if(!chosen)return
   const id=window.setTimeout(()=>{
     last.current=day
     play(chosen)
   },180)
   return ()=>window.clearTimeout(id)
 },[birthday,other,start,waiting,outdoor,night,play,event])
 useEffect(()=>{
   if(!event)return
   const id=window.setTimeout(()=>play(null),event.kind==='sky'?9300:8400)
   return ()=>window.clearTimeout(id)
 },[event,play])
 if(!event||waiting||event.kind==='sky'&&!outdoor)return null
 return <Surprise kind={event.kind} name={people[event.i]}/>
}
