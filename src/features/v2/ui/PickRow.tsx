import { useEffect, useId, useRef, useState } from 'react'
import { CalendarCheck, ChevronDown, Ellipsis, Heart, Images, MapPin, Pencil } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button, MenuItem, MenuList } from '@/components/ui'
import { Input } from '@/components/ui/Field'
import type { Pin } from '../types'
import type { PickRowProps, PickSheetProps, PlaceCardProps } from './types/ui.types'
import { categories } from './const/journal.const'
import { PUSH_COPY } from './const/push.const'
import { dayInKorea, message } from './utils/journal.utils'
import { picks, placeName, shortRegion } from './utils/places.utils'
import { isLocated } from './utils/map.utils'
import { detailActivity } from './utils/push.utils'
import { usePushSeen } from './hooks/usePushSeen'
import { useQuery } from './hooks/useJournal'
import { PickSource } from './social/Discover'
import { PlacePhoto } from './PlaceCard'
import { PinPicker } from './PinPicker'
import { Photos } from './Photos'
import { Skeleton } from './Skeleton'
import { VisitDate } from './VisitDate'
import styles from './Journal.module.scss'
import push from './Push.module.scss'
import s from './PickRow.module.scss'

export function PickRow({place,session,expanded,disabled,reveal,onRevealed,select,more,visit,toggle}:PickRowProps) {
    const {id,mine,partner,category,address,memo,thumbnail}=place
    const name=placeName(place)
    const panel=useId()
    // Keep the photo and attribution in the layout until the closing animation ends.
    const [keepContent,setKeepContent]=useState(false)
    const row=useRef<HTMLElement>(null)
    const seen=usePushSeen<HTMLDivElement>(session.push,expanded?detailActivity(place):0,id)
    const partnerName=session.state.partner?.displayName || '상대'
    const who=mine ? partner?'둘 다':'나' : partnerName
    const fresh=session.push?.fresh.picks.has(id)
    const mark=useRef<HTMLSpanElement>(null)
    const sparks=useRef<SVGSVGElement>(null)
    const state=picks(place)
    const previous=useRef(state)
    useEffect(()=>{
        const joined=previous.current==='partner' && state==='both'
        previous.current=state
        if (!joined || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const pop=mark.current?.animate([
            {transform:'scale(.87)'},{transform:'scale(1.22)',offset:.38},
            {transform:'scale(.95)',offset:.75},{transform:'scale(1)'},
        ],{duration:440,easing:'ease-out'})
        const flash=sparks.current?.animate([
            {opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(.93)',offset:.4},
            {opacity:0,transform:'scale(1.15)'},
        ],{duration:550,easing:'ease-out'})
        return ()=>{ pop?.cancel(); flash?.cancel() }
    },[state])
    useEffect(()=>{
        if (!reveal) return
        const frame=requestAnimationFrame(()=>{
            row.current?.querySelector('button')?.focus({preventScroll:true})
            row.current?.scrollIntoView({block:'center'})
            onRevealed()
        })
        return ()=>cancelAnimationFrame(frame)
    },[reveal,onRevealed])
    return <article ref={row} className={s.item} data-expanded={expanded}>
        <div className={s.top} data-interest={state}>
            <Button variant="custom" className={s.heading} aria-expanded={expanded} aria-controls={panel} onClick={select}>
                <span className={s.info}>
                    <span className={styles.thumbnail}><PlacePhoto session={session} place={place}/></span>
                    <span className={styles.summary}>
                        <b>{name}</b>
                        <small>{shortRegion(place)} · {categories[category]}</small>
                    </span>
                </span>
                {partner && <span className={s.bubble} aria-hidden>
                    <span><b>{partnerName}</b> PICK</span>
                </span>}
                <ChevronDown size={18} aria-hidden/>
            </Button>
            <Button variant="custom" className={s.heart} aria-pressed={mine} disabled={disabled}
                aria-label={mine?'내 픽 취소':'나도 픽하기'}
                aria-description={[name,who+' 픽',fresh && PUSH_COPY.newActivity].filter(Boolean).join(' · ')} onClick={toggle}>
                <span className={s.icon} aria-hidden>
                    {fresh && <span className={push.badge}/>}
                    <span ref={mark} className={s.mark}>
                        <Heart className={s.mainHeart} size={27} strokeWidth={1.8}/>
                        {partner && <Heart className={s.partnerHeart} size={19} strokeWidth={2.4}/>}
                    </span>
                    {state==='both' && <svg ref={sparks} className={s.sparks} viewBox="-28 -28 56 56">
                        <path d="M0 -5 Q.6 -.6 4 0 Q.6 .6 0 5 Q-.6 .6 -4 0 Q-.6 -.6 0 -5" transform="translate(-10 -19)"/>
                        <path d="M0 -4 Q.5 -.5 3 0 Q.5 .5 0 4 Q-.5 .5 -3 0 Q-.5 -.5 0 -4" transform="translate(17 10)"/>
                        <path d="M-22 -4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z M3 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
                    </svg>}
                </span>
            </Button>
        </div>
        <div id={panel} className={s.panel} inert={!expanded} aria-hidden={!expanded}
            onTransitionCancel={()=>setKeepContent(false)}
            onTransitionEnd={event=>{
                if (event.target!==event.currentTarget || event.propertyName!=='grid-template-rows') return
                setKeepContent(expanded)
                if (expanded) row.current?.scrollIntoView({block:'nearest',behavior:'smooth'})
            }}>
            <div>
                <div ref={seen} className={s.body}>
                    {address && <p><MapPin size={16} aria-hidden/>{address}</p>}
                    {memo && <p><Pencil size={15} aria-hidden/>{memo}</p>}
                    {(expanded || keepContent) && <PickSource session={session} placeId={id}/>}
                    {(expanded || keepContent) && thumbnail && <div className={s.photo}><PlacePhoto session={session} place={place} large/></div>}
                    <div className={s.actions}>
                        <Button variant="secondary" onClick={visit} disabled={disabled}>
                            <CalendarCheck size={18} aria-hidden/>방문 기록 남기기
                        </Button>
                        <Button variant="neutral" aria-label="후보 더보기" aria-haspopup="dialog" onClick={more} disabled={disabled}>
                            <Ellipsis size={21} aria-hidden/>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    </article>
}

function PickPhotos({session,place,uploading,setUploading}:PlaceCardProps & {
    uploading:boolean
    setUploading:(value:boolean)=>void
}) {
    const {result}=useQuery(session,'detail',{id:place.id})
    if (!result) return <Skeleton variant="pickPhotos" label="사진 불러오는 중"/>
    if (!result.ok || !result.place || result.place.kind!=='candidate') return <>
        <p role="alert">{result.ok?'이미 방문한 장소예요.':message(result)}</p>
        <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
    </>
    return <Photos session={session} place={result.place} uploading={uploading} setUploading={setUploading}/>
}

export function PickSheet({session,place,close,saved,visited,initial}:PickSheetProps) {
    const {id,version,category,address,live}=place
    const [step,setStep]=useState<'menu'|'visit'|'edit'|'photos'>(initial)
    const [date,setDate]=useState<string|null>(dayInKorea)
    const [time,setTime]=useState('')
    const [memo,setMemo]=useState(place.memo??'')
    const [pin,setPin]=useState<Pin|null>()
    const [error,setError]=useState('')
    const [uploading,setUploading]=useState(false)
    const waiting=session.busy || uploading
    const visiting=step==='visit'
    const titles={menu:placeName(place),visit:'방문 기록 남기기',edit:'장소 정보 수정',photos:'사진 추가'}
    const back=initial==='menu' && step!=='menu'
    const submit=async()=>{
        setError('')
        const response=visiting
            ? await session.save('visit',{id,version,date,...(date && time?{visitTime:time}:{})})
            : await session.save('updatePlace',{id,version,memo:memo.trim(),...(!live && pin!==undefined?{pin}:{})})
        if (response.error==='visited') return visited()
        if (!response.ok) return setError(message(response))
        if (visiting) saved()
        else close()
    }
    return <BottomSheet title={titles[step]} close={close} busy={waiting} steps={back?2:1} back={back?'후보 메뉴로 돌아가기':false}
        onBack={back?()=>{setStep('menu');setError('')}:undefined}>
        <div key={step} className={s.content}>
            {step==='menu'?<MenuList>
                <MenuItem icon={<Pencil aria-hidden/>} label={titles.edit} onClick={()=>setStep('edit')}/>
                <MenuItem icon={<Images aria-hidden/>} label={titles.photos} onClick={()=>setStep('photos')}/>
            </MenuList>:<>
                <div className={s.identity}>
                    <span className={styles.thumbnail}><PlacePhoto session={session} place={place}/></span>
                    <span className={styles.summary}><b>{placeName(place)}</b><small>{address || shortRegion(place)} · {categories[category]}</small></span>
                </div>
                {visiting && <>
                    <VisitDate value={date} change={setDate}/>
                    {date && <label>방문 시간<Input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>}
                    {place.memo && <p className={s.note}>{place.memo}</p>}
                </>}
                {step==='edit' && <>
                    <label>둘만의 메모<Input maxLength={200} value={memo} onChange={e=>setMemo(e.target.value)}/></label>
                    {!live && <PinPicker value={pin===undefined ? isLocated(place)?{latitude:place.latitude,longitude:place.longitude}:null : pin} address={address} onChange={setPin}/>}
                </>}
                {step==='photos' && <PickPhotos session={session} place={place} uploading={uploading} setUploading={setUploading}/>}
                {error && <p role="alert">{error}</p>}
                {(visiting || step==='edit') && <div data-sheet-actions>
                    <Button disabled={waiting || (visiting && (date==='' || !!date && date>dayInKorea()))} onClick={submit}>
                        {visiting?'기록 저장':'변경 저장하기'}
                    </Button>
                </div>}
            </>}
        </div>
    </BottomSheet>
}
