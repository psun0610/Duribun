import { ErrorState } from '@/components/ui/ErrorState'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { PairMark } from './PairMark'
import { PlaceSummary } from './PlaceSummary'
import { Button, MenuItem, MenuList, MoreButton } from '@/components/ui'
import { useEffect, useId, useRef, useState } from 'react'
import { CalendarCheck, ChevronDown, Images, MapPin, Pencil } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Input } from '@/components/ui/Field'
import type { Pin } from '../types'
import type { PickRowProps, PickSheetProps, PlaceCardProps } from './types/ui.types'
import { categories } from './const/journal.const'
import { PUSH_COPY } from './const/push.const'
import { dayInKorea, message } from './utils/journal.utils'
import { picks, placeName, placeRegion, shortRegion } from './utils/places.utils'
import { isLocated } from './utils/map.utils'
import { extraAddress } from './utils/screenReads'
import { useQuery } from './hooks/useJournal'
import { PickSource } from './social/Discover'
import { PlacePhoto } from './PlaceCard'
import { PinPicker } from './PinPicker'
import { Photos } from './Photos'
import { Skeleton } from './Skeleton'
import { VisitDateTime } from './VisitDate'
import styles from './Journal.module.scss'
import push from './Push.module.scss'
import s from './PickRow.module.scss'

export function PickRow({first,place,session,expanded,disabled,reveal,onRevealed,select,more,visit,toggle}:PickRowProps) {
    const {id,mine,partner,category,memo,thumbnail}=place
    const address=extraAddress(place.address,placeRegion(place),shortRegion(place))
    const name=placeName(place)
    const panel=useId()
    // Keep the photo and attribution in the layout until the closing animation ends.
    const [keepContent,setKeepContent]=useState(false)
    const row=useRef<HTMLElement>(null)
    const partnerName=session.state.partner?.displayName || '상대'
    const who=mine ? partner?'둘 다':'나' : partnerName
    const fresh=session.push?.fresh.picks.has(id)
    const state=picks(place)
    useEffect(()=>{
        if (!reveal) return
        const frame=requestAnimationFrame(()=>{
            row.current?.querySelector('button')?.focus({preventScroll:true})
            row.current?.scrollIntoView({block:'center'})
            onRevealed()
        })
        return ()=>cancelAnimationFrame(frame)
    },[reveal,onRevealed])
    return <article ref={row} data-first={first || undefined} className={s.item} data-expanded={expanded}>
        <div className={s.top} data-interest={state}>
            <Button variant="custom" className={s.heading} aria-expanded={expanded} aria-controls={panel} onClick={select}
                aria-description={fresh ? PUSH_COPY.newActivity : undefined}>
                <span className={s.info}>
                    <span className={styles.thumbnail}>
                        <PlacePhoto session={session} place={place}/>
                        {fresh && <span className={push.reviewDot+' '+s.newPick} aria-hidden/>}
                    </span>
                    <span className={styles.summary}>
                        <b>{name}</b>
                        <small>{shortRegion(place)} {categories[category]}</small>
                    </span>
                </span>
                {partner && <span className={s.bubble} aria-hidden>
                    <span><b>{partnerName}</b> PICK</span>
                </span>}
                <ChevronDown size={18} aria-hidden/>
            </Button>
            <Button variant="custom" className={s.heart} aria-pressed={mine} disabled={disabled}
                aria-label={mine?'내 픽 취소':'나도 픽하기'}
                aria-description={[name,who+' 픽'].filter(Boolean).join(' · ')} onClick={toggle}>
                <span className={s.icon} aria-hidden>
                    <PairMark kind="heart" state={state} partner={partner}/>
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
                <div className={s.body}>
                    {!address && place.live==='loading' ? <Skeleton variant="action" label="주소 불러오는 중"/> : address && <p><MapPin size={16} aria-hidden/>{address}</p>}
                    {memo && <p><Pencil size={15} aria-hidden/>{memo}</p>}
                    {place.hasPickSource!==false && <PickSource session={session} placeId={id} enabled={expanded || keepContent} showLoading={place.hasPickSource===true}/>}
                    {(expanded || keepContent) && thumbnail && <div className={s.photo}><PlacePhoto session={session} place={place} large/></div>}
                    <div className={s.actions}>
                        <Button variant="secondary" onClick={visit} disabled={disabled}>
                            <CalendarCheck size={18} aria-hidden/>방문 기록 남기기
                        </Button>
                        <MoreButton variant="neutral" aria-label="후보 더보기" aria-haspopup="dialog" onClick={more} disabled={disabled} iconSize={21}/>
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
        <ErrorState message={result.ok?'이미 방문한 장소예요.':message(result)} retry={session.refresh} label="다시 불러오기"/>
    </>
    return <Photos session={session} place={result.place} uploading={uploading} setUploading={setUploading}/>
}

export function PickSheet({session,place,close,saved,visited,initial}:PickSheetProps) {
    const {id,version,address,live}=place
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
                <PlaceSummary variant="pick" place={place} session={session}/>
                {visiting && <>
                    <VisitDateTime time={time} onTime={setTime} label="방문 시간" value={date} change={setDate}/>
                    {place.memo && <p className={s.note}>{place.memo}</p>}
                </>}
                {step==='edit' && <>
                    <label>둘만의 메모<Input maxLength={200} value={memo} onChange={e=>setMemo(e.target.value)}/></label>
                    {!live && <PinPicker value={pin===undefined ? isLocated(place)?{latitude:place.latitude,longitude:place.longitude}:null : pin} address={address} onChange={setPin}/>}
                </>}
                {step==='photos' && <PickPhotos session={session} place={place} uploading={uploading} setUploading={setUploading}/>}
                {error && <p role="alert">{error}</p>}
                {(visiting || step==='edit') && <BottomCTA>
                    <Button disabled={waiting || (visiting && (date==='' || !!date && date>dayInKorea()))} onClick={submit}>
                        {visiting?'기록 저장':'변경 저장하기'}
                    </Button>
                </BottomCTA>}
            </>}
        </div>
    </BottomSheet>
}
