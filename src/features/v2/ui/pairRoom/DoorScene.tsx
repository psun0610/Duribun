import { roomMotion } from '@/components/ui/motion'
import { Button } from '@/components/ui/Button'
import type { CSSProperties, ComponentProps } from 'react'
import type {Trip} from './roomEngine'
import {Buddy} from './Buddy'

const gate=[{x:11,y:43},{x:23.8,y:44}]
const seat={x:15,y:44.5}
type Props={trip:Trip;viewer:number;accept:(yes:boolean)=>void;people:string[];pets:ComponentProps<typeof Buddy>[]}
export function DoorScene({trip,viewer,accept,people,pets}:Props){
 const {first,phase,from,duration}=trip
 const host=viewer===first
 const waiting=phase==='waiting',leaving=phase==='passing'
 return <div data-phase={phase} data-host={first} className="doorScene" style={{'--walk-ms':duration+'ms'} as CSSProperties}
     onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
   {[0,1].map(i=>{
     const invited=i===first,slot=invited?0:1
     const stationary=!invited&&['waiting','calling','returning'].includes(phase)
     const walking=!waiting&&!stationary
     const origin=leaving?gate[slot]:invited&&['joining','waiting','returning'].includes(phase)?seat:from[i]
     const dest=stationary||phase==='returning'?from[i]:waiting||phase==='calling'?seat:gate[slot]
     const scale=stationary||phase==='returning'?1:waiting||phase==='calling' ? .86 : .71
     const initialScale=leaving ? .71 : origin===seat ? .86 : 1
     const style={'--fx':origin.x+'%','--fy':origin.y+'%','--sx':initialScale,
        '--tx':dest.x+'%','--ty':dest.y+'%','--sz':scale,'--gateway':(slot===0?11.25:19.75)+'%',
        '--step-time':(phase==='joining'&&invited?roomMotion.invitedStep:duration)+'ms'}
     return <div key={i+'-'+phase} className="doorPet" data-role={invited?'leader':'partner'} data-state={leaving?'back':walking?'step':'sit'} style={style as CSSProperties}>
       <Buddy {...pets[i]} motion={walking?'walk':'idle'} face={stationary||walking&&dest.x<=origin.x?'left':'right'}/>
     </div>
   })}
   {waiting&&<div className="outingInvite" data-recipient={!host}>
      <Button variant="neutral" className="callWords" onClick={()=>accept(!host)}
        aria-label={host?'초대 취소':people[first]+'의 산책 초대 수락'}>
        <svg viewBox="0 0 242 104" aria-hidden>
          <path d="M31 68C12 46 25 21 54 15Q76 9 102 12C140 7 186 6 211 15C232 21 237 48 224 65C212 81 178 79 157 81Q110 86 81 83Q64 84 53 79C42 90 23 96 5 92Q25 82 31 68Z"
            fill="#fffdf2" stroke="#875639" strokeWidth="3.6" strokeLinejoin="round"/>
          <path d="M30 70Q25 83 13 90Q39 87 51 75Q84 85 148 78Q195 80 218 68"
            fill="none" stroke="#ffdfa6" strokeWidth="4" strokeLinecap="round"/>
          <path d="M92 59L142 57L139 66L90 67Z" fill="#ffdaa0"/>
          <path d="M20 24L8 18M32 14L25 4" stroke="#ce774a" strokeWidth="4" strokeLinecap="round"/>
        </svg>
        <span><i>같이 </i><i>산책</i><i>하자!</i></span>
      </Button>
      {!host&&<Button variant="neutral" className="skipWalk" onClick={()=>accept(false)} aria-label="산책 초대 거절">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" aria-hidden>
          <path d="M5 6Q9 9 18 19M18 5Q13 12 6 18"/>
        </svg>
      </Button>}
   </div>}
 </div>
}
