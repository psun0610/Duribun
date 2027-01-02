import { reviewHashtag } from '@/lib/reviewTags'
import heading from './ListHeading.module.scss'
import { ReviewScore } from './ReviewScore'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { useState, useRef, useLayoutEffect } from 'react'
import { Star, Pencil, Plus } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { visitTiles, type VenueAlbum } from './utils/venueAlbum'
import { SkeletonImage } from './SkeletonImage'
import { photoUrl, type Photo, type PastVisit, type Place, type Tag } from '../types'
import { Photos } from './Photos'
import { SaveProgress } from './SaveProgress'
import type { PendingPhoto, Session } from './types/ui.types'
import { dayInKorea, formatVisitDay, message } from './utils/journal.utils'
import { saveVisitPhotos, type VisitUpload } from './utils/revisitPhotos'
import { Timeline } from './days/Timeline'
import { PairScore } from './PairScore'
import { meanScore } from './utils/venueScores'
import { useQuery } from './hooks/useJournal'
import { Writer } from './Writer'
import { Skeleton } from '@/components/ui/Skeleton'
import v from './Visits.module.scss'
import r from './Reviews.module.scss'

interface Props {
    album:VenueAlbum
    openPhoto:(id:string)=>void
    session: Session
    place: Place
    waiting: boolean
    select: (id:string)=>void
    write:()=>void
    tags:Tag[]
}

function VisitPhotos({photos,date,openPhoto,session}:Pick<Props,'openPhoto'|'session'> & {photos:Photo[];date:PastVisit['date']}) {
    const row=useRef<HTMLDivElement>(null)
    const [capacity,setCapacity]=useState(1)
    useLayoutEffect(()=>{
        const node=row.current!
        const measure=()=>setCapacity(getComputedStyle(node).gridTemplateColumns.split(' ').length)
        measure()
        const observer=new ResizeObserver(measure)
        observer.observe(node)
        return ()=>observer.disconnect()
    },[])
    const tiles=visitTiles(photos,capacity)
    return <div ref={row} className={v.visitPhotos} role="group" aria-label={formatVisitDay(date)+' 방문 사진'}>
        {tiles.map(({photo,more},i)=><Button key={photo.id} variant="custom"
            aria-label={(i+1)+'번째 사진 크게 보기'+(more?', 외 '+more+'장':'')} onClick={()=>openPhoto(photo.id)}>
            <SkeletonImage src={(session.api.photo??photoUrl)(photo.path,true)} alt="" width={68} height={68} unoptimized/>
            {more>0&&<span data-more aria-hidden>+{more}</span>}
        </Button>)}
    </div>
}

function OtherWriter({session,id,close}:{session:Session;id:string;close:()=>void}) {
    const {result,pending}=useQuery(session,'detail',{id})
    if(!result?.ok || !result.place || result.place.id!==id) return <BottomSheet title="후기 작성" close={close}>
        {result ? <p role="alert">{message(result)}</p> : <Skeleton className={v.blank}/>}
    </BottomSheet>
    return <Writer place={result.place} tags={result.tags??[]} session={session} pending={pending} close={close}/>
}

export function History({session,place,waiting,select,write,tags,album,openPhoto}:Props) {
    const [adding,setAdding]=useState(false)
    const [editing,edit]=useState<string>()
    const {visits,first}=album.timeline
    const names=[session.state.self?.displayName||'나',session.state.partner?.displayName||'상대']
    const paired=visits.filter(x=>x.average!=null)
    const average=meanScore(paired.map(x=>x.average))
    const tint=session.state.pair?.reviewStyle
    const blue=session.state.growth?.seat!==1
    const color=(mine:boolean)=>(mine?tint?.self:tint?.partner) || (mine===blue?'blue':'pink')
    const done=(id:string)=>{setAdding(false);select(id)}
    return <section className={v.history}>
        {average && <div className={v.stats}>
            <div><small>둘의 누적 평균</small><b><PairScore score={average.score}/></b></div>
            {names.map((name,i)=>{
                const value=meanScore(paired.map(x=>i?x.partnerRating:x.myRating))
                return <div key={i}><small>{name} 평균</small><b>{value?.count===paired.length?value.score.toFixed(1):'–'}</b></div>
            })}
        </div>}
        <Timeline items={visits} heading={<header>
            <h3 className={heading.countTitle}>방문 기록<small>{visits.length}회</small></h3>
            <Button variant="ghost" onClick={()=>setAdding(true)} disabled={waiting}>
                <Plus aria-hidden size={16}/>재방문 기록하기
            </Button>
        </header>}>
            {record=>{
                const current=record.id===place.id
                const mine=current ? place.myReview : null
                const entries=record.entries ?? (current ? [mine,place.partnerReview].flatMap((review,i)=>review?[{
                    mine:i===0,comment:review.comment,rating:review.rating,labels:tags.filter(t=>review.tagIds.includes(t.id)).map(t=>t.label)
                }]:[]) : [])
                const filled=!!mine || entries.some(e=>e.mine)
                const open=()=>current?write():edit(record.id)
                const photos=album.visits.get(record.id)
                const initial=first?.id===record.id
                return <div className={v.entry}>
                    <div className={v.when}>
                        <span className={v.visitLabel}>
                            {formatVisitDay(record.date)}{record.visitTime && ' '+record.visitTime}
                            {visits.length>1 && initial && <small>첫 방문</small>}
                        </span>
                        {filled&&<Button variant="custom" aria-label={formatVisitDay(record.date)+' 후기 수정'} disabled={waiting} onClick={open}><Pencil size={16}/></Button>}
                    </div>
                    {!!photos?.length && <VisitPhotos photos={photos} date={record.date} openPhoto={openPhoto} session={session}/>}
                    {!initial && !filled && (record.entries || current) && <div className={v.words}>
                        <b data-tint={color(true)}>{names[0]}</b>
                        <Button variant="custom" className={v.note} disabled={waiting} onClick={open}><Pencil size={15} aria-hidden/>후기 남기기</Button>
                    </div>}
                    {entries.map(entry=><div key={String(entry.mine)} className={v.words}>
                        <b data-tint={color(entry.mine)}>{names[entry.mine?0:1]}</b>
                        <div data-tags-only={entry.rating==null && !entry.comment?.trim()}>
                            <ReviewScore value={entry.rating} comment={entry.comment} wrap/>
                            {!!entry.labels.length&&<small>{entry.labels.map(reviewHashtag).join(' ')}</small>}
                        </div>
                    </div>)}
                    {!record.optionalRevisit && record.partnerRated && !filled && <div className={v.words}>
                        <b data-tint={color(false)}>{names[1]}</b>
                        <span className={v.secret} role="img" aria-label="비공개 별점과 후기"><Star size={14} fill="none" aria-hidden/><span className={r.hiddenScore}/><span className={v.privateReview}/></span>
                    </div>}
                    {initial && !filled && (record.entries || current) && <div className={r.review+' '+v.invite} data-tint={color(true)}>
                        <Button variant="custom" className={r.write} disabled={waiting} onClick={open}>
                            <Pencil size={19} aria-hidden/>이 장소는 어땠나요?
                        </Button>
                    </div>}
                    {!current&&record.memo&&<small>{record.memo}</small>}
                    {!record.entries&&!current&&record.preview&&<p>{record.preview}</p>}
                </div>
            }}
        </Timeline>
        {editing&&<OtherWriter session={session} id={editing} close={()=>edit(undefined)}/>}
        {adding&&<NewVisit session={session} place={place} select={select} saved={done} close={()=>setAdding(false)}/>}
    </section>
}

function NewVisit({session,place,select,saved,close}:Pick<Props,"session"|"place"|"select"> & {saved:(id:string)=>void} & {close:()=>void}) {
    const [date,setDate]=useState<string|null>(dayInKorea)
    const [photos,setPhotos]=useState<PendingPhoto[]>([])
    const [selectionError,setSelectionError]=useState('')
    const progress=useRef<VisitUpload>({ids:[]})
    const [preparing,setPreparing]=useState(false)
    const [working,setWorking]=useState(false)
    const [receipt,setReceipt]=useState<string>()
    const [error,setError]=useState('')
    const [existing,setExisting]=useState<string>()
    const same=existing ?? place.visits?.find(visit=>visit.date===date)?.id
    const busy=session.busy || working || preparing
    const submit=async()=>{
        if(busy || selectionError || (!receipt && same) || date==='' || (date && date>dayInKorea())) return
        setWorking(true)
        setError('')
        try{
            const result=receipt ? {ok:true,id:receipt} : await session.save('register',{
                kind:'visited',revisitId:place.id,version:place.version,date,
            })
            if(!result.ok || !result.id) {
                if(result.error==='same_day' && result.id) setExisting(result.id)
                else setError(message(result))
                return
            }
            if (photos.length) {
                setReceipt(result.id)
                const problem=await saveVisitPhotos(session,result.id,photos,progress.current)
                if(problem) {
                    setError(problem)
                    return
                }
            }
            saved(result.id)
        } finally {
            setWorking(false)
        }
    }
    return <BottomSheet title="재방문 기록하기" placement="bottom" busy={busy} canDismiss={()=>!!receipt || !photos.length || window.confirm('선택한 사진을 버리고 닫을까요?')} close={()=>receipt?saved(receipt):close()}>
        {!receipt&&<>
            <label>방문 날짜<Input type="date" required max={dayInKorea()} value={date??''} onChange={e=>{setDate(e.target.value);setExisting(undefined);setError('')}}/></label>
            {!same && <Photos newVisit session={session} uploading={preparing || working} setUploading={setPreparing}
                review={{pending:photos,setPending:setPhotos,draft:{},apply:()=>{},selectionError,setSelectionError}}/>}
        </>}
        {error&&<p role="alert">{error}</p>}
        {!same&&!receipt&&<small className={v.hint}>후기는 저장한 뒤에 남길 수 있어요.</small>}
        <BottomCTA>
            {same && !receipt ? <>
                <p>{date?'이미 이날 방문한 기록이 있어요.':'이미 날짜 미상으로 남긴 기록이 있어요.'}</p>
                <Button variant="neutral" disabled={busy} onClick={()=>{if(!photos.length || window.confirm('선택한 사진을 버리고 기존 기록을 볼까요?')){close();select(same)}}}>기존 기록 보기</Button>
            </> : <Button variant="primary" disabled={busy || !!selectionError || date==='' || !!date && date>dayInKorea()} onClick={submit}>
                {receipt?'사진 저장 다시 시도':'기록하기'}
            </Button>}
        </BottomCTA>
        {working && <SaveProgress/>}
    </BottomSheet>
}
