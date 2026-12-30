import { Button } from '@/components/ui/Button'
import {useState,useEffect,useRef,type PointerEvent,type Dispatch,type SetStateAction} from 'react'
import {Check,ChevronLeft,ChevronRight,PenLine,Heart} from 'lucide-react'
import {PetArt} from '../pet/PetArt'
import {Curl,paperShape} from './PaperCurve'
import { PageLoading } from './BookLoading'
import {PicturePage} from './PicturePage'
import {useHouse} from './hooks/house'
import {requestBook,fresh} from './utils/bookData'
import type {BookProps,Side,Flip,Drag,Draft,Diary,Page,Update} from './types/books.types'

function Pet({i}:{i:Side}) {
 const {state}=useHouse()
 const grown=i?state.growth?.partner:state.growth
 return <PetArt species={grown?.pet?.species??state.pair?.pet?.species??'hamster'}
     item={grown?.item} count={grown?.xp??0} motion={false}/>
}

function SavedPage({page}:{page:Page}) {
 const {url}=useHouse()
 const [entry,load]=useState<Diary>()
 const [failure,fail]=useState(false)
 const [epoch,retry]=useState(0)
 useEffect(()=>{
   const abort=new AbortController()
   requestBook(url+'&op=page&id='+page.id,{signal:abort.signal})
     .then(r=>{if(!abort.signal.aborted)load(r.entry)})
     .catch(()=>{if(!abort.signal.aborted)fail(true)})
   return ()=>abort.abort()
 },[url,page.id,epoch])
 if(!entry && failure)return <div className="waitingPaper"><Button variant="neutral" onClick={()=>{fail(false);retry(v=>v+1)}}>다시 불러오기</Button></div>
 if(!entry)return <PageLoading/>
 return <PicturePage entry={{...entry,date:page.date,redo:[]}} update={()=>{}}/>
}

function Cover({owner}:{owner:Side}){
 const {people}=useHouse()
 return <div className="clothCover">
  <div className="lacePatch">
    <div className="sewnRibbon"><svg viewBox="0 0 84 48" aria-hidden>
    <g fill={owner?'#7bb5a4':'#fa989e'} stroke={owner?'#458373':'#c5656a'} strokeWidth="2" strokeLinejoin="round">
      <path d="M39 18Q29 34 15 38l10 2 1 6 17-22 15 21 3-8 10-1-24-19z"/>
      <path d="M41 15Q7-8 6 10Q-2 44 41 23Q80 44 79 15Q77-6 44 15Z"/><path d="M26 14l15 6 16-5" fill="none"/><rect x="35" y="12" width="14" height="15" rx="6"/>
    </g></svg></div>
    <b>{people[owner]}의 그림일기</b>
    <div className="clothPortrait"><Pet i={owner}/></div>
    <span className="patchFlowers">✿ ♡ ✿</span>
  </div>
 </div>
}


export function Journal({pending,setDraft}:{pending:{draft:Draft;id:string};setDraft:Dispatch<SetStateAction<{draft:Draft;id:string}>>}) {
 const {snapshot,people,save,saving}=useHouse()
 const [owner,choose]=useState<Side>(0)
 const {draft,id}=pending
 const update:Update=changes=>{
    const nextId=crypto.randomUUID()
    setDraft(old=>({draft:{...old.draft,...changes},id:nextId}))
 }
 async function submit(){
    const {body,sky,lines}=draft
    const ok=await save({op:'diary',entry:{body,sky,lines},id})
    if(ok)setDraft(old=>old.id===id?{draft:fresh(),id:''}:old)
    return ok
 }
 return <div className="journalShell" data-owner={owner}>
   <div className="bookTabs" role="group" aria-label="일기장 선택">
    {([0,1] as const).map(i=><Button variant="neutral" key={i} data-person={i} disabled={saving} aria-label={people[i]+'의 일기장'} aria-pressed={owner===i} onClick={()=>choose(i)}>
      <span><Pet i={i}/></span><b className="bookmarkName">{people[i]}</b>
    </Button>)}
   </div>
   <Volume key={owner} owner={owner} pages={snapshot?.pages.filter(n=>n.owner===owner)??[]} draft={draft} update={update} save={submit}/>
 </div>
}

function Volume({owner,pages,draft,update,save}:BookProps){
 const mine=owner===0
 const {people,saving}=useHouse()
 const [index,turn]=useState(pages.length-1)
 const [flip,setFlip]=useState<Flip|null>(null)
 const paper=useRef<HTMLDivElement>(null),hand=useRef<Drag|null>(null),raf=useRef(0),moving=useRef(false)
 const last=mine?pages.length:Math.max(0,pages.length-1)
 const writing=mine&&index===pages.length
 const shape=flip?paperShape(flip.p,flip.target>index,flip.bend):null
 const blocked=useRef(false)
 useEffect(()=>()=>cancelAnimationFrame(raf.current),[])
 async function leave(){
   if(!writing||saving||moving.current||!canSave)return
   if(await save())turn(pages.length)
 }
 function glide(target:number,progress=0,commit=true,bend=.23,speed=0){
   if(moving.current||target< -1||target>last||target===index)return
   if(matchMedia('(prefers-reduced-motion: reduce)').matches) {
     if(commit)turn(target)
     setFlip(null)
     return
   }
   moving.current=true
   const start=performance.now(),end=commit?1:0
   const distance=Math.abs(end-progress)
   const duration=progress===0?530:Math.min(475,165+distance*315/(1+Math.max(0,speed)*.55))
   const slope=progress?Math.min(2.35,Math.max(0,speed)*duration/(Math.max(.05,distance)*1000)):0
   function tick(now:number){
     const t=Math.min(1,Math.max(0,(now-start)/duration))
     const ease=t*t*(3-2*t)+slope*t*(1-t)*(1-t)
     if(t<1){
       setFlip({target,p:progress+(end-progress)*ease,bend:bend+(.21-bend)*ease})
       raf.current=requestAnimationFrame(tick)
     }else{
       moving.current=false
       if(commit)turn(target)
       setFlip(null)
     }
   }
   raf.current=requestAnimationFrame(tick)
 }
 function down(e:PointerEvent){
   if(!(e.target instanceof Element))return
   blocked.current=false
   const corner=e.target instanceof Element&&e.target.closest('.foldCorner')
   if(moving.current||hand.current||e.button!==0||(!corner&&e.target instanceof Element&&e.target.closest('button,textarea,.paintbox,.writingPad[data-edit=true],.sketchArea[data-edit=true]')))return
   const box=paper.current!.getBoundingClientRect()
   const dir=corner?(corner.classList.contains('next')?1:-1):0
   hand.current={id:e.pointerId,x:e.clientX,y:e.clientY,w:box.width,h:box.height,time:e.timeStamp,prev:e.timeStamp,speed:0,drag:false,p:0,bend:0,target:index,dir}
   if(corner)corner.setPointerCapture(e.pointerId)
 }
 function move(e:PointerEvent){
   const g=hand.current
   if(!g||g.id!==e.pointerId)return
   const dx=e.clientX-g.x,dy=e.clientY-g.y
   if(!g.drag){
     if(!g.dir&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){hand.current=null;return}
     if(Math.abs(dx)<7)return
     blocked.current=true
     if(g.dir*dx>0)return
     g.target=index+(g.dir||(dx<0?1:-1))
     if(g.target< -1||g.target>last){hand.current=null;return}
     g.drag=true
     if(!g.dir)e.currentTarget.setPointerCapture(e.pointerId)
   }
   const next=Math.min(.997,Math.max(.004,(index-g.target)*dx/(g.w*.92)))
   const dt=e.timeStamp-g.prev
   if(dt>0)g.speed=g.speed*.32+Math.max(-5,Math.min(5,1000*(next-g.p)/dt))*.68
   g.bend=Math.max(.06,Math.min(.295,(g.dir ? .225:.14)-dy/g.h*.53))
   g.prev=e.timeStamp;g.p=next
   setFlip({target:g.target,p:g.p,bend:g.bend})
 }
 function release(e:PointerEvent,cancel=false){
   const g=hand.current
   if(!g||g.id!==e.pointerId)return
   hand.current=null
   if(cancel)blocked.current=true
   if(g.drag){
     const speed=e.timeStamp-g.prev<85?g.speed:0
     const commit=!cancel&&(g.p>.32||g.p>.095&&speed>1.05)&&!(speed< -1.25&&g.p<.67)
     glide(g.target,g.p,commit,g.bend,commit?speed:-speed)
   }
 }
 function content(n:number,live:boolean){
   if(n<0)return <Cover owner={owner}/>
   const blank=n>=pages.length
   if(blank&&!mine)return <div className="waitingPaper"><span><Pet i={owner}/></span>{people[owner]}의 첫 그림일기를 기다려요</div>
   return blank ? <PicturePage entry={draft} editable={live} update={update}/> : <SavedPage key={pages[n].id} page={pages[n]}/>
 }
 const style=shape?{clipPath:shape.clipPath}:undefined
 const canSave=draft.body.trim().length>0||draft.lines.some(l=>l.pen>=0)
 return <div className="journalView" data-cover={index<0} data-moving={!!flip}
    onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={e=>release(e,true)}
    onLostPointerCapture={e=>{if(e.target===e.currentTarget||e.target instanceof Element&&e.target.closest('.foldCorner'))release(e,true)}}
    onClickCapture={e=>{if(e.detail&&blocked.current){e.preventDefault();e.stopPropagation();blocked.current=false}}}
    onKeyDown={e=>{if(e.target instanceof Element&&e.target.closest('textarea'))return;if(e.key==='ArrowLeft')glide(index-1);if(e.key==='ArrowRight')glide(index+1)}}>
  <div className="facingPage" onClick={()=>glide(index-1)}>
   {index>0?content(index-1,false):<div className="paperFly"><div className="bookPlate"><span><Pet i={0}/></span><span><Pet i={1}/></span><Heart size={22} fill="#ff8596"/></div><strong>우리의 하루</strong></div>}
  </div>
  <div className="diaryBook" ref={paper}>
   {flip&&<div className="paperBelow" aria-hidden="true" inert>{content(flip.target,true)}</div>}
   <div className="paperTurn" data-turning={!!flip} style={style} key={index+(writing?'new':'read')} onClick={()=>{if(index<0)glide(0)}}>
    {content(index,true)}
   </div>
   {shape&&<Curl shape={shape}/>}
  </div>
  {index>=0&&<Button variant="neutral" aria-label="왼쪽 모서리 넘기기" className="foldCorner prev" onClick={()=>glide(index-1)}><ChevronRight/></Button>}
  {index<last&&<Button variant="neutral" aria-label="오른쪽 모서리 넘기기" className="foldCorner next" onClick={()=>glide(index+1)}><ChevronRight/></Button>}
  <div className="turnPage"><Button variant="neutral" aria-label="이전 일기" disabled={index<0} onClick={()=>glide(index-1)}><ChevronLeft/></Button>
    <span aria-live="polite">{index<0?'표지':writing?'새 페이지':!pages.length?'첫 장':(index+1)+' / '+pages.length}</span>
    <Button variant="neutral" aria-label="다음 일기" disabled={index>=last} onClick={()=>glide(index+1)}><ChevronRight/></Button>
  </div>
  <div className="bookTools">
   {index<0?<Button variant="neutral" onClick={()=>glide(0)}>펼치기<ChevronRight/></Button>:writing?
     <Button variant="neutral" disabled={!canSave||saving} onClick={leave} aria-label="일기 남기기" aria-describedby={!pages.length?"diary-sharing":undefined}><Check/>일기 남기기{!pages.length && <small id="diary-sharing">둘이 함께 읽어요</small>}</Button>:mine?
       <Button variant="neutral" onClick={()=>glide(pages.length)}><PenLine/>새 일기 쓰기</Button>:null}
  </div>
 </div>
}
