import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import {useState,useRef,useLayoutEffect,type PointerEvent,type MouseEvent,type CSSProperties} from 'react'
import {PenLine,Sun,Cloud,CloudRain,Snowflake,Undo2,Redo2,Eraser} from 'lucide-react'
import type {Draft,Stroke,Point,Paint,Update} from './types/books.types'
import {todayKst} from './utils/bookData'
const paints=['#513934','#ec5267','#ffaf2b','#489963','#458ad3','#9260b9']
const colors=['흑갈색','빨강','노랑','초록','파랑','보라']
const weather=[Sun,Cloud,CloudRain,Snowflake]
const skies=['맑음','흐림','비','눈']

// Coordinates stay on a 600 × 300 sheet even when the book resizes.
// A dry lead leaves separate flakes. Replay the exact same grain on both sides.
const tips=new Map()
function flakes(color:string):HTMLCanvasElement{
 if(tips.has(color))return tips.get(color)
 const tip=document.createElement('canvas')
 tip.width=tip.height=20
 const g=tip.getContext('2d')!
 g.fillStyle=color
 let v=827
 for(let y=0;y<20;y++)for(let x=0;x<20;x++){
   v=(Math.imul(v,1664525)+1013904223)>>>0
   const strength=v/4294967296
   const d=Math.hypot(x-9.5,(y-9.5)*1.15)/10
   if(d>1||strength<.49)continue
   g.globalAlpha=(strength-.36)*(1-d*d)*1.11
   g.fillRect(x,y,1.25,1.25)
 }
 tips.set(color,tip)
 return tip
}
function trace(c:CanvasRenderingContext2D,line:Stroke,from=-1){
 const replay=from<0
 from=Math.max(0,from)
 const pts=line.pts
 if(line.pen===-1){
   c.save()
   c.globalCompositeOperation='destination-out'
   c.lineWidth=34;c.lineCap=c.lineJoin='round'
   c.beginPath();c.moveTo(pts[from][0],pts[from][1])
   if(pts.length===1)c.lineTo(pts[0][0]+.01,pts[0][1])
   for(let i=from+1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1])
   c.stroke();c.restore()
   return
 }
 const tip=flakes(paints[line.pen])
 c.imageSmoothingEnabled=false
 const stamp=(x:number,y:number,w:number,t:number)=>{
   const dx=.99*Math.sin(t*13.71),dy=1.16*Math.cos(t*5.079)
   c.drawImage(tip,x-w*.5+dx,y-w*.5+dy,w,w)
 }
 if(pts.length===1||replay){
   const [x,y]=pts[0]
   for(let i=0;i<4;i++)stamp(x,y,10.5,i)
 }
 for(let i=from+1;i<pts.length;i++){
   const [x,y,w=1]=pts[i-1],[xx,yy,ww=1]=pts[i]
   const dist=Math.hypot(xx-x,yy-y)
   const steps=Math.ceil(dist/1.16)
   const thick=12.4-Math.min(4,dist*.078)
   for(let k=1;k<=steps;k++){
     const f=k/steps
     stamp(x+(xx-x)*f,y+(yy-y)*f,thick*(w+(ww-w)*f),k+i*181)
   }
 }
}


// A fixed paper tooth keeps the flecks stationary as strokes overlap.
let tooth:string
function grain(){
 if(tooth)return tooth
 const a=document.createElement('canvas')
 a.width=a.height=144
 const ctx=a.getContext('2d')!
 ctx.fillRect(0,0,144,144)
 ctx.globalCompositeOperation='destination-out'
 let seed=137
 for(let i=0;i<144*144;i++){
   seed=Math.imul(seed,48271)>>>0
   if(seed%100<25){
     ctx.globalAlpha=(.32+(seed%17)*.029)*.86
     ctx.fillRect(i%144,Math.floor(i/144),seed%5===0?2:1,1)
   }
 }
 tooth='url('+a.toDataURL()+')'
 return tooth
}
function Sketch({lines,editable,change,redo}:Paint){
 const ref=useRef<HTMLCanvasElement>(null),stroke=useRef<(Stroke & {id:number}) | null>(null)
 const [pen,pick]=useState(0)
 const [busy,drawing]=useState(false)
 function paint(){
   const c=ref.current!.getContext('2d')!
   c.clearRect(0,0,600,300)
   lines.forEach(l=>trace(c,l))
   if(stroke.current)trace(c,stroke.current)
 }
 useLayoutEffect(()=>{ paint() })
 function point(e:PointerEvent):Point{
   const r=ref.current!.getBoundingClientRect()
   return [Math.min(600,Math.max(0,Math.round((e.clientX-r.left)*6000/r.width)/10)),
     Math.min(300,Math.max(0,Math.round((e.clientY-r.top)*3000/r.height)/10)),
     e.pointerType==='pen'&&e.pressure ? Math.round((.62+e.pressure*.8)*100)/100:1]
 }
 function start(e:PointerEvent){
   if(!editable||e.button!==0||stroke.current)return
   e.stopPropagation()
   e.currentTarget.setPointerCapture(e.pointerId)
   stroke.current={id:e.pointerId,pen,pts:[point(e)]}
   drawing(true)
   paint()
 }
 function move(e:PointerEvent){
   const s=stroke.current
   if(!s||e.pointerId!==s.id)return
   const a=point(e),b=s.pts.at(-1)!
   if(Math.hypot(a[0]-b[0],a[1]-b[1])<.65)return
   s.pts.push(a)
   trace(ref.current!.getContext('2d')!,s,s.pts.length-2)
 }
 function end(e:PointerEvent,cancel=false){
   const s=stroke.current
   if(!s||s.id!==e.pointerId)return
   stroke.current=null
   drawing(false)
   if(cancel)paint()
   else change({lines:[...lines,{pen:s.pen,pts:s.pts}],redo:[]})
 }
 return <>
  <div className="sketchArea" data-edit={editable} style={{"--tooth":grain()} as CSSProperties}>
   <canvas ref={ref} width="600" height="300" aria-label={editable?'그림 그리기':'일기 그림'} onPointerDown={start} onPointerMove={move} onPointerUp={e=>end(e)} onPointerCancel={e=>end(e,true)} onLostPointerCapture={e=>end(e,true)}/>
   {editable&&!busy&&!lines.length&&<div className="drawHint"><PenLine size={18}/>여기에 그려 봐</div>}
  </div>
  {editable&&<div className="paintbox" role="group" aria-label="색연필">
    {paints.map((c,n)=><Button variant="neutral" key={c} aria-label={colors[n]} aria-pressed={n===pen} onClick={()=>pick(n)}><i style={{'--pencil':c} as CSSProperties}/></Button>)}
    <Button variant="neutral" aria-label="지우개" aria-pressed={pen===-1} onClick={()=>pick(-1)}><Eraser/></Button>
    <Button variant="neutral" aria-label="실행 취소" disabled={!lines.length} onClick={()=>change({lines:lines.slice(0,-1),redo:[...redo,lines.at(-1)!]})}><Undo2/></Button>
    <Button variant="neutral" aria-label="다시 실행" disabled={!redo.length} onClick={()=>change({lines:[...lines,redo.at(-1)!],redo:redo.slice(0,-1)})}><Redo2/></Button>
  </div>}
 </>
}

const segmenter=Intl.Segmenter?new Intl.Segmenter('ko',{granularity:'grapheme'}):null
function cellData(body:string){
 const cells=[]
 let index=0
 for(const unit of segmenter?segmenter.segment(body):Array.from(body)){
   const char=typeof unit==='string'?unit:unit.segment
   if(char==='\n'){
     do cells.push({char:'',index})
     while(cells.length%10!==0)
   }else cells.push({char,index})
   index+=char.length
 }
 return cells
}
function Squares({body,edit,change}:{body:string;edit:boolean;change:Update}){
 const cells=cellData(body)
 const [rows,count]=useState(5)
 useLayoutEffect(()=>{const box=grid.current!;const measure=()=>count(Math.max(1,Math.floor(box.clientHeight*10/box.clientWidth)));measure();const watch=new ResizeObserver(measure);watch.observe(box);return()=>watch.disconnect()},[])
 const input=useRef<HTMLTextAreaElement>(null),grid=useRef<HTMLDivElement>(null)
 const [range,select]=useState<[number,number]|null>(null)
 const mark=()=>{const a=input.current;if(a&&a===document.activeElement)select([a.selectionStart,a.selectionEnd])}
 const pos=range?cells.findIndex(c=>c.index>=range[0]):-1
 const cursor=pos<0?cells.length:pos
 useLayoutEffect(()=>{
   if(!range||!grid.current)return
   const box=grid.current,cell=box.children[cursor] as HTMLElement
   if(!cell)return
   if(cell.offsetTop+cell.offsetHeight>box.clientHeight+box.scrollTop)box.scrollTo(0,cell.offsetTop+cell.offsetHeight-box.clientHeight)
   else if(cell.offsetTop<box.scrollTop)box.scrollTo(0,cell.offsetTop)
 },[cursor,body,range])
 function tap(e:MouseEvent){
   if(!(e.target instanceof HTMLElement))return
   if(!edit)return
   const at=Number(e.target.dataset.i)
   if(!Number.isFinite(at))return
   const edge=e.target.getBoundingClientRect()
   const target=cells[at+(e.clientX>edge.left+edge.width*.6&&cells[at]?.char?1:0)]?.index??body.length
   input.current!.focus({preventScroll:true})
   input.current!.setSelectionRange(target,target)
   mark()
 }
 return <div className="writingPad" data-edit={edit}>
  <div className="squareGrid" ref={grid} aria-hidden onClick={tap} data-write={edit}>
   {Array.from({length:Math.max(rows*10,Math.ceil((cells.length+(edit?1:0))/10)*10)},(_,i)=>{
      const c=cells[i],hint=!body&&edit&&!range?'오늘은 어떤 하루?'.at(i):''
      return <i data-i={i} key={i} data-char={c?.char||hint} data-placeholder={!!hint} className={range&&range[0]===range[1]&&cursor===i?'pencilCaret':range&&c&&c.index>=range[0]&&c.index<range[1]?'inkSel':''}/>
   })}
  </div>
  {edit?<Textarea maxLength={1000} rows={1} ref={input} aria-label="일기 내용" autoComplete="off" autoCorrect="off" spellCheck={false} value={body}
    onFocus={mark} onSelect={mark} onKeyUp={mark} onBlur={()=>select(null)}
    onChange={e=>{change({body:e.target.value});mark()}}/>:<span className="inkText">{body}</span>}
 </div>
}

// Mark the chosen pictogram with the same red lead as the drawing pad.
// Let the line cross its start like a pencil lifting off the paper.
const pencilRings=new Map<number,string>()
function ringFor(choice:number){
 if(!pencilRings.has(choice)){
   const surface=document.createElement('canvas')
   surface.width=surface.height=100
   const pts:Point[]=Array.from({length:114},(_,i)=>{
     const f=i/113,t=-1.14+.13*choice+f*7.12
     const r=39+1.9*Math.sin(t*3+.65*choice)+1.15*Math.sin(5*t+choice)-3.4*f
     const x=r*Math.cos(t),y=.95*r*Math.sin(t)
     return [49+x+y*.135+4*f,51+y-x*.1-5*f,.78+.1*Math.sin(t*4)-.32*f**6]
   })
   trace(surface.getContext('2d')!,{pen:1,pts})
   pencilRings.set(choice,surface.toDataURL())
 }
 return pencilRings.get(choice)
}

function WeatherRow({sky,editable,update}:{sky:number;editable:boolean;update:Update}){
 return <div className="skyChoice" role={editable?'group':'img'} aria-label={editable?'날씨':sky<0?'날씨 미선택':'날씨 '+skies[sky]}>
  {weather.map((Icon,n)=>{
   const selected=n===sky
   // eslint-disable-next-line @next/next/no-img-element -- Generated local canvas data URL.
   const mark=<><Icon aria-hidden/>{selected&&<img className="pencilRing" alt="" draggable={false} src={ringFor(n)}/>}</>
   return editable
    ? <Button variant="neutral" type="button" key={n} aria-pressed={selected} aria-label={skies[n]} onClick={()=>update({sky:selected?-1:n})}>{mark}</Button>
    : <span key={n} aria-hidden data-picked={selected}>{mark}</span>
  })}
 </div>
}

export function PicturePage({entry,editable=false,update}:{entry:Draft & {date?:string};editable?:boolean;update:Update}){
 const rawDate=entry.date||todayKst()
 return <div className="picturePage">
   <div className="pageDate">
    <time dateTime={rawDate}>{rawDate.replaceAll('-','.')}</time>
    <WeatherRow sky={entry.sky} editable={editable} update={update}/>

   </div>
   <Sketch lines={entry.lines} editable={editable} change={update} redo={entry.redo}/>
   <Squares body={entry.body} edit={editable} change={update}/>
 </div>
}
