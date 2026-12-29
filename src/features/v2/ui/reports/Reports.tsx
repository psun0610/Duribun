import { useState } from 'react'
import { Camera, ChevronLeft, ChevronRight, Info, MapPin, Star } from 'lucide-react'
import { Button, Select } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Notes } from '../../days/days.types'
import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { PlacePhoto } from '../PlaceCard'
import { DayQuote } from '../days/DayQuote'
import { Count } from './HomeSummary'
import { MonthLine } from './MonthLine'
import { monthly, taste, venue } from './summary'
import { dayInKorea, formatDay } from '../utils/journal.utils'
import { placeName, visitDate } from '../utils/places.utils'
import { categories } from '../const/journal.const'
import { SkeletonImage } from '../SkeletonImage'
import s from './Reports.module.scss'

interface Props {
    kind:'monthly'|'taste'
    rows:Place[]
    notes:Notes
    session:Session
    onDate:(date:string)=>void
    onDetail:(id:string)=>void
    onDue:()=>void
    rank:()=>void
    close:()=>void
}

const pairName=(session:Session)=>{
    const self=session.state.self?.displayName||'나'
    const end=self.charCodeAt(self.length-1)
    return self+(end>=44032 && end<=55203 && (end-44032)%28?'과 ':'와 ')+(session.state.partner?.displayName||'상대')
}

const monthText=(key:string)=>key.slice(0,4)+'년 '+Number(key.slice(5))+'월'
const offset=(key:string,step:number)=>{
    const date=new Date(key+'-01')
    date.setUTCMonth(date.getUTCMonth()+step)
    return date.toISOString().slice(0,7)
}
const fromMonth=(rows:Place[],now:string)=>{
    const first=rows.reduce((min,p)=>p.date && p.date<min?p.date.slice(0,7):min,now)
    const list=[]
    for(let key=now;key>=first && list.length<1200;key=offset(key,-1)) list.push(key)
    return list
}

function PaperPet({pose}:{pose:string}) {
    return <div className={s.paperPet}>
        <svg viewBox="0 0 190 136" aria-hidden>
            <path d="M0 110Q91 132 79 63C68 36 38 81 85 74Q99 71 127 19Q150 3 177 20" strokeDasharray="4 4" fill="none" stroke="currentColor"/>
            <path d="M41 26l-6-8m15 5-2-14m13 18 6-9" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
            <path d="M89 3l3 10 10 3-10 3-3 10-3-10-10-3 10-3zM55 85l2 8 7 2-7 2-2 8-2-8-7-2 7-2z" fill="currentColor"/>
        </svg>
        <SkeletonImage width={144} height={144} alt="" src={'/duri/'+pose+'.webp'} unoptimized/>
    </div>
}

function PlaceLine({place,session,onDetail,rank,score,label}:{place:Place;session:Session;onDetail:Props['onDetail'];rank?:number;score?:number;label?:string}){
    return <Button variant="custom" className={s.place} onClick={()=>onDetail(place.id)}>
        {rank && <b>{rank}</b>}
        <span className={s.photo}><PlacePhoto session={session} place={place}/></span>
        <span><strong>{placeName(place)}</strong><small>{label ?? visitDate(place.date,dayInKorea())}</small></span>
        {score!=null && <b><Star size={15} fill="currentColor"/>{score.toFixed(1)}</b>}
        <ChevronRight size={16}/>
    </Button>
}

function Memory({days,notes,session,onDate}:{days:ReturnType<typeof monthly>['days'];notes:Notes;session:Session;onDate:Props['onDate']}){
    const [page,go]=useState(0)
    const [touch,setTouch]=useState<number>()
    const index=Math.min(page,days.length-1)
    const day=days[index]
    if(!day) return null
    const {date,visits}=day
    const note=notes[date]
    const places=visits.slice().sort((a,b)=>(note?.order.includes(a.id)?note.order.indexOf(a.id):Infinity)-(note?.order.includes(b.id)?note.order.indexOf(b.id):Infinity))
    const photos=places.flatMap(p=>(p.photos ?? []).map(photo=>({p,photo}))).sort((a,b)=>Number(b.photo.id===note?.cover)-Number(a.photo.id===note?.cover))
    const slides=photos.length?photos.map(({p,photo})=>({...p,thumbnail:photo.path})):places
    return <section className={s.section}>
        <div className={s.row}><h3>그날, 기억나?</h3>
            {days.length>1 && <span className={s.chooser}>
                <Button variant="custom" aria-label="앞장 보기" disabled={!index} onClick={()=>go(index-1)}><ChevronLeft size={18}/></Button>
                <span aria-live="polite">{index+1} / {days.length}</span>
                <Button variant="custom" aria-label="다음 장 보기" disabled={index===days.length-1} onClick={()=>go(index+1)}><ChevronRight size={18}/></Button>
            </span>}
        </div>
        <Button variant="custom" className={s.memory} aria-label={formatDay(date)+' 날짜 상세 보기'}
            onTouchStart={e=>setTouch(e.touches[0].clientX)}
            onTouchEnd={e=>{const dx=e.changedTouches[0].clientX-(touch??0)
                if(touch!=null && Math.abs(dx)>45) go(Math.min(days.length-1,Math.max(0,index-Math.sign(dx))))
                setTouch(undefined)
            }} onClick={()=>onDate(date)}>
            <span className={s.scrap} key={date}>{slides.slice(0,2).map((p,i)=>
                <span className={s.print} key={p.thumbnail ?? p.id}><span><PlacePhoto session={session} place={p} large/></span>
                    {i?'♥':date.replaceAll('-','. ')}</span>)}
            </span>
            <span className={s.row}><b>{note?.title||placeName(places[0])+(places.length>1?' 외 '+(places.length-1)+'곳':'')}</b><ChevronRight size={16}/></span>
            {note?.line && <DayQuote>{note.line}</DayQuote>}
            {(places.length>1||note?.title) && <small>{places.map(placeName).join(', ')}</small>}
        </Button>
    </section>
}

function Monthly({rows,notes,session,onDate,onDetail,setBusy,busy}:Props & {busy:boolean;setBusy:(v:boolean)=>void}){
    const today=dayInKorea().slice(0,7)
    const months=fromMonth(rows,today)
    const [month,setMonth]=useState(today)
    const {days,most,counts,entries}=monthly(rows,month)
    const number=Number(month.slice(5))
    const first=months.at(-1)!
    const types=(['restaurant','cafe','activity','pending'] as const).map(key=>({
        key,n:days.filter(day=>day.visits.some(p=>p.category===key)).length,
    })).filter(t=>t.n>0)
    const info=taste(entries)
    const best=info.pairs.slice().sort((a,b)=>info.grade(b)-info.grade(a))[0]
    const repeats=taste(rows.filter(p=>p.date && p.date.slice(0,7)<=month)).frequent.filter(p=>entries.some(v=>venue(v)===venue(p)))
    const sameWeekday=most && most[1]===days.length
    return <>
        <div className={s.monthPicker}>
            <Button variant="custom" aria-label="이전 달" disabled={busy||month<=first} onClick={()=>setMonth(offset(month,-1))}><ChevronLeft size={20}/></Button>
            <Select aria-label="리포트 월" value={month} disabled={busy} onChange={event=>setMonth(event.target.value)}>
                {months.map(key=><option key={key} value={key}>{monthText(key)}</option>)}
            </Select>
            <Button variant="custom" aria-label="다음 달" disabled={busy||month>=today} onClick={()=>setMonth(offset(month,1))}><ChevronRight size={20}/></Button>
        </div>
        <div className={s.paper} key={month}>
            <div className={s.hero}>
                <strong>{pairName(session)}의 {number}월</strong>
                <h3>함께 보낸</h3>
                <b className={s.big}><Count value={counts.days}/>일</b>
                <PaperPet pose="trip"/>
            </div>
            <div className={s.counts}><span><MapPin size={14}/>다녀온 곳 <b><Count value={counts.places}/>곳</b></span>
                <span><Camera size={14}/>사진 <b><Count value={counts.photos}/>장</b></span>
            </div>
            <p>{!most?'이달에 남긴 발자국이 없어요.':days.length===1 ? formatDay(days[0].date)+'의 기억을 꺼내 봐요.':
                sameWeekday?<>{number}월엔 모두 <b>{most[0]}요일</b>에 만났어요.</>:<>가장 자주 만난 요일은 <b>{most[0]}요일</b>이에요.</>}</p>
        </div>
        <Memory key={'memory'+month} days={days} notes={notes} session={session} onDate={onDate}/>
        {!!types.length && <section className={s.section}>
            <h3>우리, 뭐 하며 보냈지?</h3>
            {types.map(({key,n})=><div className={s.bar} key={key}>
                {categories[key]}<span><i style={{width:n/days.length*100+'%'}}/></span><b><Count value={n}/>일</b>
            </div>)}
        </section>}
        {!!repeats.length && <section className={s.section}><h3>또 찾아간 곳</h3>
            {repeats.slice(0,3).map(p=><PlaceLine key={p.id} place={p} session={session} onDetail={onDetail}
                label={'누적 '+rows.filter(v=>venue(v)===venue(p) && v.date && v.date.slice(0,7)<=month).length+'회'}/>)}
        </section>}
        {best && <section className={s.section}><h3>둘의 별점이 가장 높았던 곳</h3>
            <PlaceLine place={best} session={session} onDetail={onDetail} score={info.grade(best)}/>
        </section>}
        <MonthLine key={'line'+month} month={month} session={session} onBusy={setBusy}/>
    </>
}

function Taste({rows,session,onDetail,rank,onDue}:Props) {
    const [chapter,setChapter]=useState(0)
    const [help,setHelp]=useState(false)
    const data=taste(rows)
    const {percent,pairs,perfect,different,cafes,frequent,due}=data
    const tabs=[perfect.length?'둘 다 만점':'닮은 취향','다른 취향','최애 카페','자주 간 곳']
    const items=[perfect.length?perfect:pairs.filter(p=>data.difference(p)<=.5),different,cafes,frequent][chapter]
    const names=[session.state.self?.displayName,session.state.partner?.displayName]
    const pose=['letter','trip','full','hello'][chapter]
    const p=items[0]
    return <>
        <div className={s.paper} data-taste>
            <div className={s.hero}>
                <strong>{pairName(session)}의 취향 리포트</strong>
                <h3>{percent===null?'취향을 알아가는 중':percent===100?'고른 별까지 똑같아':percent>=75?'우리, 꽤 닮았네':'닮은 듯 다른 우리'}</h3>
                {percent!==null && <b className={s.big}><Count value={percent}/>%</b>}
                <PaperPet pose={pose}/>
            </div>
            <Button variant="custom" aria-expanded={help} className={s.help} onClick={()=>setHelp(!help)}>취향 일치도 <Info size={14}/></Button>
            {help && <p>지점마다 둘 다 평가한 마지막 방문을 골라 별점 차이의 평균을 구해요. 차이가 없으면 100%, 4.5점이면 0%예요.</p>}
            <p>{percent===null?'같은 곳에 둘 다 별점을 남기면 리포트가 열려요.':<>
                함께 평가한 <b>{pairs.length}곳 중 {data.alike}곳</b>에서<br/>별점이 같거나 반 개만큼 달랐어요.</>}</p>
        </div>
        <div className={s.chapters} role="group" aria-label="취향별 추억">
            {tabs.map((name,i)=><Button variant="custom" key={name} aria-pressed={i===chapter} onClick={()=>setChapter(i)}>{name}</Button>)}
        </div>
        <section className={s.section}>
            <h3>{[perfect.length?'우리 둘 다, 별 다섯 개':'고른 별이 닮았던 날','같은 곳에서, 다른 마음','우리 둘이 사랑한 카페','다시 또 발걸음이 닿은 곳'][chapter]}</h3>
            {p ? <Button variant="custom" onClick={()=>onDetail(p.id)} className={s.feature}>
                <span className={s.print}><span><PlacePhoto session={session} place={p}/></span>{visitDate(p.date,dayInKorea())}</span>
                <span><strong>{placeName(p)}</strong>
                    {chapter===3 ? <b>{data.visits(p)}번 방문</b> :
                        <b><Star size={16} fill="currentColor"/>{chapter===1?data.difference(p).toFixed(1)+'점 차이':data.grade(p).toFixed(1)}</b>}
                    {[p.preview||p.myReview?.comment,p.partnerPreview||p.partnerReview?.comment].map((comment,i)=>
                        comment && p.myRated && p.partnerRated ? <span key={i}><small>{names[i]}</small>“{comment}”</span>:null)}
                </span>
            </Button>: <p>{['아직 별점이 비슷한 곳이 없어요.','아직 서로 다르게 평가한 곳이 없어요.','같이 별점을 준 카페가 없어요.','같은 곳을 두 번 이상 방문하면 여기에 모여요.'][chapter]}</p>}
            {items.slice(1).map(place=><PlaceLine key={place.id} place={place} session={session} onDetail={onDetail}
                label={chapter===3?data.visits(place)+'회 방문':undefined} score={chapter===3?undefined:data.grade(place)}/>)}
        </section>
        <section className={s.section}>
            <div className={s.row}><h3>우리 커플 인생 맛집</h3><Button variant="custom" onClick={rank}>전체 랭킹<ChevronRight size={15}/></Button></div>
            {!data.restaurant.length && <p>둘 다 평가한 음식점이 여기에 모여요.</p>}
            {data.restaurant.slice(0,3).map((place,i)=><PlaceLine key={place.id} place={place} rank={i+1}
                session={session} onDetail={onDetail} score={data.grade(place)}/>)}
        </section>
        {!!pairs.length && <section className={s.section}>
            <h3>누가 별을 더 후하게 줬을까?</h3>
            {[data.mine,data.other].map((value,i)=><div key={i} className={s.bar}>
                {names[i]}<span><i style={{width:value*20+'%'}}/></span><b>{value.toFixed(1)}점</b>
            </div>)}
        </section>}
        {!!due.length && <Button variant="neutral" onClick={onDue}>내가 별점 남길 곳 {due.length}곳<ChevronRight size={16}/></Button>}
    </>
}

export function Reports(props:Props){
    const [busy,setBusy]=useState(false)
    return <BottomSheet pagePath={`/app/journal/${props.kind}`} title={props.kind==='monthly'?'월간 리포트':'우리 취향'} back="홈으로" busy={busy}
        close={props.close} className={s.sheet}>
        {props.kind==='monthly'?<Monthly {...props} setBusy={setBusy} busy={busy}/>:<Taste {...props}/>}
    </BottomSheet>
}
