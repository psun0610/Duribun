import { useState } from 'react'
import { CalendarDays, Check, ChevronRight, Plus, Star } from 'lucide-react'

import { Button, Input } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { photoUrl, type PastVisit, type Place } from '../types'
import { Art } from './Art'
import { SkeletonImage } from './SkeletonImage'
import { VisitDate } from './VisitDate'
import { RegistrationPhotos } from './RegistrationPhotos'
import { SaveProgress } from './SaveProgress'
import type { PendingPhoto, Session } from './types/ui.types'
import { dayInKorea, formatDay, message } from './utils/journal.utils'
import { uploadRegistrationPhotos } from './utils/registrationPhotos'
import v from './Visits.module.scss'

interface Props {
    session: Session
    place: Place
    waiting: boolean
    select: (id:string)=>void
    saved: (id:string)=>void
    openDay?: (date:string)=>void
}

export const History = (props:Props) => {
    const {session,place,waiting,select,openDay}=props
    const [adding,setAdding]=useState(false)
    const visits:PastVisit[] = place.visits ?? [place]
    const url=session.api.photo ?? photoUrl
    return <section className={v.history}>
        <header>
            <h3>방문 기록 <b>{visits.length}회</b></h3>
            <Button variant="ghost" onClick={()=>setAdding(true)} disabled={waiting}>
                <Plus aria-hidden size={16}/>다시 방문 기록하기
            </Button>
        </header>
        {visits.map(record=>{
            const current=record.id===place.id
            const preview=[record.visitTime,record.memo || record.preview].filter(Boolean).join(' ')
            return <Button key={record.id} variant="custom" className={v.row} onClick={()=>select(record.id)}
                disabled={waiting} aria-current={current?'true':undefined}>
                {record.thumbnail?<SkeletonImage alt="" width={46} height={46} src={url(record.thumbnail,true)} unoptimized/>
                    :<Art category={place.category}/>}
                <span><strong>{formatDay(record.date)}{current&&<small>현재</small>}</strong>
                    {preview&&<small>{preview}</small>}</span>
                {record.average!=null && <b><Star size={13} aria-hidden/>{record.average.toFixed(1)}</b>}
                {current ? <Check size={16} aria-hidden/> : <ChevronRight size={16} aria-hidden/>}
            </Button>
        })}
        {place.date && openDay && <Button variant="ghost" className={v.day} onClick={()=>openDay(place.date!)}>
            <CalendarDays size={17} aria-hidden/>이날의 기록<ChevronRight size={16} aria-hidden/>
        </Button>}
        {adding && <NewVisit {...props} close={()=>setAdding(false)}/>}
    </section>
}

function NewVisit({session,place,select,saved,close}:Props & {close:()=>void}) {
    const [date,setDate]=useState<string|null>(dayInKorea)
    const [time,setTime]=useState('')
    const [memo,setMemo]=useState('')
    const [photos,setPhotos]=useState<PendingPhoto[]>([])
    const [preparing,setPreparing]=useState(false)
    const [working,setWorking]=useState(false)
    const [receipt,setReceipt]=useState<string>()
    const [error,setError]=useState('')
    const [existing,setExisting]=useState<string>()
    const same=existing ?? place.visits?.find(visit=>visit.date===date)?.id
    const busy=session.busy || working || preparing
    const submit=async()=>{
        if(busy || same || date==='' || (date && date>dayInKorea())) return
        setWorking(true)
        setError('')
        try{
            const result=receipt ? {ok:true,id:receipt} : await session.save('register',{
                kind:'visited',revisitId:place.id,version:place.version,date,
                ...(date && time ? {visitTime:time} : {}),memo:memo.trim(),
            })
            if(!result.ok || !result.id) {
                if(result.error==='same_day' && result.id) setExisting(result.id)
                else setError(message(result))
                return
            }
            if (photos.length) {
                setReceipt(result.id)
                const uploaded=await uploadRegistrationPhotos(session,result.id,photos)
                if (uploaded.remaining.length) {
                    setPhotos(uploaded.remaining)
                    setError(uploaded.error ?? '남은 사진을 다시 저장해 주세요.')
                    return
                }
            }
            saved(result.id)
        } finally {
            setWorking(false)
        }
    }
    return <BottomSheet title="다시 방문 기록하기" back busy={busy} close={()=>receipt?saved(receipt):close()}>
        <h3>{place.name}</h3>
        {!receipt&&<>
            <VisitDate value={date} change={value=>{setDate(value);setExisting(undefined);setError('')}}/>
            {date&&<label>시간<Input value={time} type="time" onChange={e=>setTime(e.target.value)}/></label>}
            <label>둘만의 메모<Input value={memo} maxLength={200} onChange={e=>setMemo(e.target.value)}/></label>
            <RegistrationPhotos items={photos} change={setPhotos} busy={working || session.busy} preparing={setPreparing}/>
        </>}
        {error&&<p role="alert">{error}</p>}
        <div data-sheet-actions>
            {same && !receipt ? <>
                <p>{date?'이미 이날 방문한 기록이 있어요.':'이미 날짜 미상으로 남긴 기록이 있어요.'}</p>
                <Button variant="neutral" disabled={busy} onClick={()=>{close();select(same)}}>기존 기록 보기</Button>
            </> : <Button variant="primary" disabled={busy || date==='' || !!date && date>dayInKorea()} onClick={submit}>
                {receipt?'남은 사진 다시 저장':'기록 저장'}
            </Button>}
        </div>
        {working && <SaveProgress/>}
    </BottomSheet>
}
