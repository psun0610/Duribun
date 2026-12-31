/* eslint-disable @next/next/no-img-element -- Private blobs and authenticated media cannot use the public image optimizer. */
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import {memo,useRef,useEffect,useState} from 'react'
import {Heart,ImagePlus,Minus,Plus} from 'lucide-react'
import {useHouse} from './hooks/house'
import {blank,frameFile} from './utils/bookData'
import type {DetailsProps,Picture} from './types/books.types'

const frames=['나무','폴라로이드','꽃잎','타원','돼지꼬리','하트','테이프','발바닥']
export function Photo({pic}:{pic:Picture}){
 if(!pic.src)return null
 const w=Math.max(1,pic.ratio)*pic.scale,h=Math.max(1,1/pic.ratio)*pic.scale
 return <img alt="액자에 담은 사진" draggable={false} src={pic.src} style={{width:w*100+'%',height:h*100+'%',left:50+pic.x*100+'%',top:50+pic.y*100+'%'}}/>
}
function Doodle({rim}:{rim:number}){
 return <svg className="filmPen" viewBox="0 0 108 132" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
  {rim===0&&<g stroke="#74462e" strokeWidth="1.65" opacity=".6">
   <path d="M6 4q26 3 57 0m6 0q20 1 29 0M4 26v30q4 12 0 23v29M104 15l-1 39m0 26v36M15 128q42-4 62 0h18"/>
   <path d="M27 6q6-5 11 0M4 13Q0 6 8 4M104 9l-5-5M4 127l5-6m94 6-5-5"/>
  </g>}
  {rim===4&&<g stroke="#613725">
   <path strokeWidth="3.9" d="M12 103C23 86 23 129 40 119C53 111 45 101 40 107C32 118 53 131 66 117Q74 106 67 105C56 104 62 126 78 119Q86 116 90 102"/>
   <path d="m86 93-4-7m10 9 4-11m2 15 7-4" strokeWidth="3.3"/>
   <path d="M5 96q-5-7 3-10M8 91l6-6" stroke="#fd8591" strokeWidth="4"/>
  </g>}
  {rim===5&&<g stroke="#e74f69" strokeWidth="3.5">
   <path fill="#ff94a6" d="M39 111Q25 93 21 106Q18 114 38 124Q60 110 52 104Q45 100 39 111Z"/>
   <path d="M72 108C58 95 54 108 76 119C98 98 83 91 72 108Z"/>
   <path d="m15 103-6-7m9 3-3-9m78 9 7-7m-10 1 2-9"/>
   <path d="M29 107l-3 2" stroke="#fff7e7"/>
  </g>}
  {rim===7&&[0,1].map(i=><g key={i} fill="#734132" transform={i?'translate(81 110) rotate(18)':'translate(32 113) rotate(-22)'}>
    <path d="M0-5Q4-5 10 4Q13 10 4 9Q0 7-5 9Q-12 9-9 3Q-4-5 0-5Z"/>
    {[-10,0,10].map((x,j)=><ellipse key={x} cx={x} cy={j===1?-12:-8} rx="3.4" ry="4.3"/>)}
  </g>)}
 </svg>
}

export function Editor(){
 const {pic,snapshot,save,close,saving}=useHouse()
 const album=snapshot?.album??[]
 const [base]=useState(snapshot?.frameId??null)
 const chosen=useRef<File|null>(null)
 const [pendingImage,prepare]=useState(false)
 const version=useRef(0)
 const token=useRef({key:'',id:''})
 async function commit(p:Picture) {
   const {frame,scale,x,y,ratio,photo}=p
   const key=JSON.stringify(p)
   if(token.current.key!==key)token.current={key,id:crypto.randomUUID()}
   const id=token.current.id
   const file=p.src && chosen.current?chosen.current:undefined
   if(await save({op:file?'print':'frame',id,base,photo,entry:{frame,scale,x,y,ratio}},file))close()
 }
 const [v,edit]=useState(pic)
 const focus=useRef<HTMLInputElement>(null),url=useRef(''),pending=useRef(0),hand=useRef<{x:number;y:number;ox:number;oy:number}|null>(null)
 const [msg,hint]=useState(''),[ready,ok]=useState(false)
 function load(src:string,prior?:Picture){
   if(url.current&&url.current!==src)URL.revokeObjectURL(url.current)
   url.current=prior?'':src
   if(prior)chosen.current=null
   edit(prior?{...prior,frame:v.frame}:blank(src,v.frame));hint('');ok(false)
 }
 async function choose(f?:File){
   if(!f)return
   const n=++version.current
   prepare(true)
   try{
     const file=await frameFile(f)
     if(version.current!==n)return
     chosen.current=file
     load(URL.createObjectURL(file))
   }catch(e){if(version.current===n)hint(e instanceof Error ? e.message:'사진을 다시 골라 주세요.')}
   finally{if(version.current===n)prepare(false)}
 }
 useEffect(()=>{
   if(!v.src)return
   const img=new Image(),id=++pending.current
   img.onload=()=>{if(pending.current===id){edit(s=>({...s,ratio:img.naturalWidth/img.naturalHeight}));ok(true)}}
   img.onerror=()=>{if(pending.current===id){hint('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.');ok(false)}}
   img.src=v.src
   return ()=>{img.onload=img.onerror=null}
 },[v.src])
 useEffect(()=>()=>{version.current++;if(url.current)URL.revokeObjectURL(url.current)},[])
 function place(x:number,y:number,scale=v.scale){
   const bound=(n:number,k:number)=>Math.min(k,Math.max(-k,n))
   edit({...v,scale,x:bound(x,(Math.max(1,v.ratio)*scale-1)/2),y:bound(y,(Math.max(1,1/v.ratio)*scale-1)/2)})
 }
 return <fieldset className="frameEditor" disabled={saving||pendingImage}>
  {!v.src?<Button variant="neutral" className="firstPhoto" onClick={()=>focus.current?.click()}><span><ImagePlus size={30}/></span>내 사진 고르기</Button>:<>
  <div className="framePaper" data-rim={v.frame}>
    <div className="frameCrop" role="group" aria-label="사진 위치" tabIndex={0}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);hand.current={x:e.clientX,y:e.clientY,ox:v.x,oy:v.y}}}
      onPointerMove={e=>{const g=hand.current;if(!g)return
        const s=e.currentTarget.clientWidth;place(g.ox+(e.clientX-g.x)/s,g.oy+(e.clientY-g.y)/s)}}
      onKeyDown={e=>{const keys:Record<string,[number,number]>={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,-.04],ArrowDown:[0,.04]}; const q=keys[e.key];if(q){e.preventDefault();place(v.x+q[0],v.y+q[1])}}}
      onLostPointerCapture={()=>hand.current=null}>
      {ready&&<Photo pic={v}/>}
    </div>
    <Doodle rim={v.frame}/>
  </div>
  <div className="rimList" role="group" aria-label="액자 모양">{[1,0,4,5,6,7,2,3].map(frame=><Button variant="neutral" key={frame} aria-pressed={frame===v.frame} onClick={()=>edit({...v,frame})}>
    <span data-rim={frame} aria-hidden="true"><i><img src={v.src} alt=""/></i><Doodle rim={frame}/></span>{frames[frame]}
  </Button>)}</div>
  <label className="photoZoom"><Minus size={16}/><Input type="range" aria-label="사진 확대" min="1" max="3" step=".02" value={v.scale} onChange={e=>place(v.x,v.y,+e.target.value)}/><Plus size={16}/></label>
  </>}
  <Input ref={focus} type="file" accept="image/*" hidden onChange={e=>{void choose(e.target.files?.[0]);e.target.value=''}}/>
  {(v.src||album.length>0)&&<div className="pictureChoices">
   <Button variant="neutral" aria-label="새 사진 추가" onClick={()=>focus.current?.click()}><ImagePlus/></Button>
   {album.map((p,n)=><Button variant="neutral" key={p.src} aria-label={'우리 사진 '+(n+1)} aria-pressed={p.src===v.src} onClick={()=>{if(v.src!==p.src)load(p.src,p)}}><img loading="lazy" src={p.src} alt=""/></Button>)}
  </div>}
  {snapshot?.frameId!==base ? <p role="alert">상대가 액자를 바꿨어요. 다시 열어 확인해 주세요.</p> : msg&&<p role="alert">{msg}</p>}
  {v.src&&<Button variant="neutral" className="primary" disabled={!ready || snapshot?.frameId!==base} onClick={()=>void commit(v)}>액자에 걸기</Button>}
  {pic.src&&<Button variant="neutral" className="plainLink" disabled={snapshot?.frameId!==base} onClick={()=>void commit(blank())}>사진 내리기</Button>}
 </fieldset>
}

function Door({go,disabled,night,opened,accept}:{go:()=>void;disabled:boolean;night:boolean;opened?:boolean;accept?:boolean}){
 return <Button variant="neutral" className="walkDoor" data-open={opened} disabled={disabled} aria-label={accept?"같이 산책하기":"산책 나가기"} onPointerDown={e=>e.stopPropagation()} onClick={go}>
   <svg viewBox="0 0 104 208" preserveAspectRatio="none" aria-hidden>
    <path d="M3 205V48C3-11 101-11 101 48V205Z" fill="#f5bc83" stroke="#bc865e" strokeWidth="3"/>
    <path d="M10 201V49C10-2 94-2 94 49V201Z" fill={night?'#4a5488':'#a9e1f8'}/>
    <circle cx="63" cy="47" r="14" fill={night?'#fff7c3':'#ffe58f'}/>
    <path d="M10 164q32-51 57-18q13-18 27-18v73H10Z" fill={night?'#538374':'#93c580'}/>
    <path d="M45 201Q85 175 42 149Q112 170 85 201" fill="#f5dba3"/>
    <g className="doorLeaf" stroke="#b77655" strokeWidth="2.3" strokeLinejoin="round">
      <path d="M9 201V50a43 43 0 1 1 86 0V201Z" fill="#d3895d"/>
      <path d="M14 196V51a38 38 0 1 1 76 0V196Z" fill="#ffc890" stroke="#ffe4bc"/>
      <path d="M19 116V52a33 33 0 1 1 66 0v64Z" fill={night?'#535981':'#bce3ec'} stroke="#d89666" strokeWidth="4"/>
      {night?<path d="M37 41q0 7-6 7 6 0 6 7 0-7 6-7-6 0-6-7M69 56q0 5-4 5 4 0 4 5 0-5 4-5-4 0-4-5M63 31q0 4-4 4 4 0 4 4 0-4 4-4-4 0-4-4" fill="#ffecaf" stroke="#fff6cc" strokeWidth="1.1"/>:<path d="M24 63q-1-7 6-7 5-14 13-3 8 2 5 10" fill="#fffef7" stroke="none"/>}
      <path d="M20 100q18-24 41-10l23-11v37H20" fill={night?'#4a6664':'#9ec88a'} stroke="none"/>
      <path d="M20 109q5-11 11-8 10-10 21 3 14-8 19-6 4-13 13-8v26H20" fill={night?'#395650':'#71aa70'} stroke="none"/>
      <path d="M59 94q-32 7-14 23h15q-25-15-1-23" fill={night?'#9a977c':'#ffedc6'} stroke="none"/>
      <path d="M52 19v97M20 71h64M18 116h68" stroke="#fff4d6" strokeWidth="4"/>
      <path d="M23 141h57v44H23Z" fill="#f0b177" stroke="#cf8d59"/>
      <path d="M27 146h49v34H27Z" fill="#ffc894" stroke="#ffe2af"/>
      <circle cx="82" cy="130" r="7.4" fill="#e7a35d"/>
      <circle cx="81" cy="128" r="6.8" fill="#ffe886"/>
      <circle cx="79" cy="126" r="2.5" fill="#fff7cc" stroke="none"/>
    </g>
    <g strokeLinejoin="round">
      <path d="M13 208H91L102 224Q52 234 1 224Z" fill="#d48261" stroke="#b57351" strokeWidth="1.8"/>
      <path d="M18 212H86L93 221Q53 228 10 221Z" fill="none" stroke="#ffe0ae" strokeWidth="1.8" strokeDasharray="3 2"/>
      {[40,62].map((x,i)=><g key={x} transform={'translate('+x+' '+(i?216:219)+') rotate('+(i?14:-13)+') scale(.93 .7)'} fill="#ffedc8"><ellipse cy="2" rx="4" ry="3"/><circle cx="-5" cy="-3" r="1.75"/><circle cy="-5" r="1.85"/><circle cx="5" cy="-3" r="1.75"/></g>)}
    </g>
   </svg>
 </Button>
}
export const Details=memo(function Details({i,disabled,go,night,trip}:DetailsProps){
 const {pic,open,snapshot,people}=useHouse()
 const [seen,mark]=useState<string>()
 const newest=snapshot?.pages.findLast(n=>n.owner!==i)?.id
 const mail=newest&&newest!==seen
 return <>
  <Door go={go} disabled={disabled&&!trip?.accept} night={night} opened={!!trip?.open} accept={trip?.accept}/>
  <Button variant="neutral" className="wallPrint" data-rim={pic.frame} aria-label="액자 사진 선택" onPointerDown={e=>e.stopPropagation()} disabled={disabled} onClick={()=>open({kind:'frame',i})}>
   {pic.src?<div className="fixedPrint"><Photo pic={pic}/></div>:<Heart/>}<Doodle rim={pic.frame}/>
  </Button>
  <div className="frontTable" aria-hidden="true">
   <svg viewBox="0 0 280 150" preserveAspectRatio="none" strokeLinejoin="round" stroke="#bb7951" strokeWidth="2.5">
    <ellipse cx="140" cy="131" rx="132" ry="16" fill="#a15a32" opacity=".18" stroke="none"/>
    <path d="M27 76H47L42 131Q35 139 26 131ZM234 76h19l2 55q-7 7-16 0Z" fill="#c07a53"/>
    <path d="M24 70H255V105Q143 121 24 105Z" fill="#de945d"/>
    <path d="M4 68Q4 48 28 22Q39 12 85 11H203Q241 12 250 25L275 60V78Q275 95 246 98Q127 107 26 97Q5 95 4 80Z" fill="#e5a66a"/>
    <path d="M4 65Q18 22 32 15Q46 7 139 7Q229 7 244 16Q253 21 275 62Q283 82 251 84Q147 93 24 84Q0 83 4 65Z" fill="#ffda9e"/>
    <path d="M9 68Q9 78 29 79Q141 87 248 79Q271 78 270 65" fill="none" stroke="#fff0bb" strokeWidth="3.7" strokeLinecap="round"/>
    <path d="M67 22H92m-48 51h31m130 0h33m-25-45h16" stroke="#f3be89" strokeLinecap="round"/>
    <path d="M21 48L90 16L137 46L104 83L101 98L30 93V81Z" fill="url(#gingham)" stroke="#d49368" strokeWidth="1.7"/>
    <ellipse cx="76" cy="55" rx="49" ry="22" fill="#eabf8c"/>
    <ellipse cx="76" cy="51" rx="49" ry="22" fill="#fffced"/>
    <ellipse cx="76" cy="50" rx="40" ry="15" fill="#fff1d0" stroke="#f4cfac" strokeWidth="2"/>
    <path d="M40 85l-2 17m10-17-2 17m10-16-2 17m10-17-2 17m10-16-2 16m10-16-2 17m10-17-2 17m10-17-2 18" stroke="#fff3cf" strokeWidth="2.6"/>
   </svg>
  </div>
  <Button variant="neutral" className="bookDesk" aria-label={people[i]+'의 일기장 열기'} onPointerDown={e=>e.stopPropagation()} disabled={disabled} onClick={()=>{mark(newest);open({kind:'book',i})}}>
   <svg viewBox="0 0 130 91" preserveAspectRatio="none" aria-hidden>
    <g className="diaryArt" stroke="#a45054" strokeWidth="2.4" strokeLinejoin="round">
     <path d="M12 68L23 9H100L106 68V76Q106 80 99 80H14Z" opacity=".18" stroke="none" fill="#ac6845"/>
     <path d="M11 66L26 11H95L101 70Q101 76 97 76H16Q9 76 11 66Z" fill="#fff5d5"/>
     <path d="M11 65L24 8Q24 5 30 5H91Q96 5 96 10L101 62Q102 66 96 66H13Z" fill="#fd9395"/>
     <path d="M35 6L24 66" stroke="#dd6b7b" strokeWidth="5"/>
     <path d="M71 73L70 86L77 81L83 86L84 73" fill="#d96367" strokeWidth="1.8"/>
     <path d="M40 14H89L92 57H32Z" fill="none" stroke="#fff2cc" strokeDasharray="3 3" strokeWidth="1.3"/>
     <path d="M63 29C49 12 36 34 62 49C89 34 77 13 63 29Z" fill="#fff8dd" stroke="none"/>
    </g>
    <g transform="rotate(-13 115 49)" stroke="#ad7644" strokeWidth="1.6">
      <path d="M110 25H120V66L115 76L110 66Z" fill="#fff6db"/>
      <path d="M110 21H120V61H110Z" fill="#ffcb57"/>
      <rect x="110" y="18" width="10" height="10" rx="2" fill="#ff9086"/>
      <path d="M114 71H116L115 76Z"/>
    </g>
   </svg>
   {mail&&<i/>}
  </Button>
 </>
})
