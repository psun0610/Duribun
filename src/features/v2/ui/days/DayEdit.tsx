import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { useState } from 'react'
import { Check, ChevronDown, ChevronUp } from 'lucide-react'
import { Button, Input, Textarea } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'

import { placeName } from '../utils/places.utils'
import { PhotoImage } from './Tiles'
import type { DayEditProps } from './types/day.types'
import { dayReference, editNote, inTimeOrder, stepPosition } from './utils/day.utils'
import s from './Details.module.scss'

export function DayEdit({day,session,close,dayNotes,reload}:DayEditProps) {
    // Bind the draft to the opened revision even if a partner edits in the meantime.
    const [initial]=useState(day)
    const when=dayReference(initial.date)
    const [title,setTitle]=useState(initial.note?.title ?? '')
    const [line,setLine]=useState(initial.note?.line ?? '')
    const [cover,setCover]=useState<string|null>()
    const [items,setItems]=useState(initial.items)
    const [manual,setManual]=useState(!!initial.note?.order.length)
    const [busy,setBusy]=useState(false)
    const [error,setError]=useState('')
    const active = cover===undefined ? initial.photos[0]?.id : cover
    const save=async ()=>{
        if (busy) return
        setBusy(true)
        setError('')
        const state = await dayNotes.save(editNote(initial,title,line,cover,manual,items))
        if (state!=='error') await reload()
        if (state==='saved') return close()
        setBusy(false)
        setError(state==='stale' ? '하루 기록이 변경됐어요. 닫고 다시 열어 최신 기록을 확인해 주세요.' :
            '저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
    const move=(index:number,delta:number)=>{
        setManual(true)
        setItems(stepPosition(items,index,delta))
    }
    return <BottomSheet pagePath={`/app/journal/day/${day.date}/edit`} title="하루 꾸미기"
        preventRefresh={title!==(initial.note?.title??'') || line!==(initial.note?.line??'') || cover!==undefined || items!==initial.items || manual!==!!initial.note?.order.length} className={s.detail} back close={close} busy={busy}>
        {!!day.photos.length && <section className={s.picker}>
            <h3>대표 사진</h3>
            <div className={s.strip}>
                {day.photos.map((photo,index)=><Button variant="custom" key={photo.id}
                    aria-label={placeName(photo.visit)+' 대표 사진 '+(index+1)} aria-pressed={active===photo.id}
                    onClick={()=>setCover(active===photo.id ? null : photo.id)}>
                    <PhotoImage item={photo} session={session}/>
                    {active===photo.id && <Check size={17}/>}
                </Button>)}
            </div>
        </section>}
        <label>{when}의 제목
            <Input autoComplete="off" maxLength={40} value={title} onChange={e=>setTitle(e.target.value)}
                placeholder={when+'을 어떤 이름으로 기억할까요?'}/>
        </label>
        <label>{when}의 한 줄
            <Textarea autoComplete="off" rows={2} maxLength={150} value={line} onChange={e=>setLine(e.target.value)}
                placeholder={when+' 네가 한 말 중에 오래 기억하고 싶은 건…'}/>
        </label>
        <section>
            <div className={s.row}>
                <h3>방문 순서</h3>
                <Button variant="ghost" className={s.link} onClick={()=>{setItems(inTimeOrder(items));setManual(false)}}>
                    시간순 정렬
                </Button>
            </div>
            {items.map((place,index)=>{
                const name=placeName(place)
                return <div className={s.order} key={place.id}>
                    <span className={s.copy}>
                        <b>{name}</b>
                        <small>{place.visitTime?'직접 입력':'시간 미상'}</small>
                    </span>
                    <Input type="time" aria-label={name+' 시간'} value={place.visitTime ?? ''}
                        onChange={e=>setItems(items.map(p=>p===place?{...p,visitTime:e.target.value || null}:p))}/>
                    {([-1,1] as const).map(delta=>
                        <Button variant="custom" key={delta} aria-label={name+(delta===1?' 아래로':' 위로')}
                            disabled={!items[index+delta] || !!items[index+delta].visitTime!==!!place.visitTime}
                            onClick={()=>move(index,delta)}>
                            {delta===1?<ChevronDown size={17}/>:<ChevronUp size={17}/>}
                        </Button>)}
                </div>
            })}
        </section>
        {error && <p role="alert">{error}</p>}
        <FixedBottomCTA><Button variant="primary" isLoading={busy} onClick={()=>void save()}>저장하기</Button></FixedBottomCTA>
    </BottomSheet>
}
