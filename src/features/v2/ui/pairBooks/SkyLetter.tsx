import { Button } from '@/components/ui/Button'
import {useEffect,useRef,useState,type PointerEvent} from 'react'
import {PenLine,RotateCcw,Send,Undo2,X} from 'lucide-react'
import {DroneSky} from '../pairRoom/DroneSky'
import {useHouse} from './hooks/house'
import type {Point,SkyLetterProps} from './types/books.types'

const clamp=(n:number,a:number,b:number)=>Math.min(b,Math.max(a,n))
const line=(path:Point[])=>path.map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ')
export function SkyLetter({locked,onSketch,onWatch,sunset,dual}:SkyLetterProps) {
 const {people,snapshot,save,saving,hint}=useHouse()
 const [mode,set]=useState('idle')
 const [lines,change]=useState<Point[][]>([])
 const [run,restart]=useState(0)
 const work=useRef({pointer:null as number|null,origin:0})
 const token=useRef<{lines:Point[][];id:string}|null>(null)
 const other=1,sky=snapshot?.letter,incoming=sky?.from===other
 const fresh=incoming&&!sky.read
 const show=mode==='play'&&(!sky||fresh)?'idle':mode
 useEffect(()=>{
   if(show!=='draw')return
   onSketch(true)
   return ()=>onSketch(false)
 },[show,onSketch])
 useEffect(()=>{
   if(show!=='play'||!onWatch)return
   onWatch(true)
   return ()=>onWatch(false)
 },[show,onWatch])
 async function replay(){
   if(!sky || saving)return
   work.current.pointer=null
   if(fresh && !(await save({op:'open',id:sky.id})))return
   restart(n=>n+1)
   set('play')
 }
 function add(e:PointerEvent<SVGSVGElement>,first=false){
   if(saving)return
   const a=work.current
   if(first){
     if(e.button!==0||a.pointer!==null)return
     e.currentTarget.setPointerCapture(e.pointerId)
     a.pointer=e.pointerId
     a.origin=performance.now()-(lines.length?lines.at(-1)!.at(-1)![2]+160:0)
   }
   if(a.pointer!==e.pointerId)return
   const r=e.currentTarget.getBoundingClientRect()
   const pt:Point=[Math.round(clamp((e.clientX-r.left)*400/r.width,0,400)),Math.round(clamp((e.clientY-r.top)*240/r.height,0,240)),Math.round(performance.now()-a.origin)]
   change(old=>{
     if(first)return [...old,[pt]]
     const last=old.at(-1)!,prev=last?.at(-1)
     if(!prev||Math.hypot(prev[0]-pt[0],prev[1]-pt[1])<1)return old
     return [...old.slice(0,-1),[...last,pt]]
   })
 }
 function stop(e:PointerEvent<SVGSVGElement>){
   if(work.current.pointer===e.pointerId)work.current.pointer=null
 }

 async function send(){
   if(!lines.length||fresh||saving||work.current.pointer!==null)return
   if(token.current?.lines!==lines)token.current={lines,id:crypto.randomUUID()}
   if(!await save({op:'letter',entry:lines,id:token.current.id,base:sky?.id??null}))return
   change([])
   restart(n=>n+1)
   set('play')
 }
 function close(){work.current.pointer=null;set('idle');hint('')}
 const openMail=<Button variant="neutral" className={'plane '+(fresh?'fresh':'')} aria-label={fresh?'하늘 편지 열기':'하늘 편지'}
    disabled={saving||!snapshot||(show==='idle'&&locked)} onClick={sky?replay:()=>set('draw')}>
    <Send/>{fresh?people[other]+'의 편지':'하늘 편지'}</Button>
 return <div data-sky="" className={'sky '+show+(dual?' dual':'')}>
   {show==='idle'?openMail:<>
     {show==='draw'?<svg className="ink" aria-label="손그림 영역" viewBox="0 0 400 240" preserveAspectRatio="none"
       onPointerDown={e=>add(e,true)} onPointerMove={e=>add(e)}
       onPointerUp={e=>{add(e);stop(e)}} onPointerCancel={stop} onLostPointerCapture={stop}>
       {lines.map((path,i)=>path.length===1
         ?<circle key={i} cx={path[0][0]} cy={path[0][1]} r="2.8" fill="#fff"/>
         :<path key={i} d={line(path)} fill="none" stroke={sunset?'#fff7d2':'#fff'} strokeWidth="4.6" strokeLinecap="round" strokeLinejoin="round"/>)}
     </svg>:<DroneSky key={run} lines={sky!.lines} sender={people[sky!.from]}/>}
     <div className="writing">
       {show==='draw'?<>
         <Button variant="neutral" aria-label="한 획 지우기" onClick={()=>change(l=>l.slice(0,-1))} disabled={!lines.length||saving}><Undo2/></Button>
         {fresh?openMail:lines.length?<Button variant="neutral" className="sendIt" disabled={saving} onClick={send}><Send/>{people[other]}에게 남기기</Button>:<span>하늘에 그려 보세요</span>}
       </>:<>
         <Button variant="neutral" aria-label="편지 다시 보기" onClick={replay}><RotateCcw/></Button>
         <Button variant="neutral" onClick={()=>set('draw')}><PenLine/>{incoming?'답장 그리기':'다시 쓰기'}</Button>
       </>}
       <Button variant="neutral" aria-label="편지 닫기" onClick={close} disabled={saving}><X/></Button>
     </div>

   </>}
 </div>
}
