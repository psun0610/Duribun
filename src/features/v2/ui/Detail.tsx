import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { usePushSeen } from './hooks/usePushSeen'
import { detailActivity } from './utils/push.utils'
import { useState } from 'react'
import { Skeleton } from './Skeleton'
import { LocationPreview } from './LocationPreview'
import { CalendarDays, Heart, MapPin, Pencil } from 'lucide-react'
import { photoUrl, type Pin, type Place } from '../types'
import type { Session, Tab, Target } from './types/ui.types'
import { copy, categories } from './const/journal.const'
import { dayInKorea, message, formatDay } from './utils/journal.utils'
import { isLocated } from './utils/map.utils'
import { useQuery } from './hooks/useJournal'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Art } from './Art'
import { PhotoCarousel } from './PhotoCarousel'
import { Photos } from './Photos'
import { Writer } from './Writer'
import { TwoLines } from './pairMemory/TwoLines'
import { Reviews } from './Reviews'
import { VisitDate } from './VisitDate'
import { PinPicker } from './PinPicker'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'

interface Props {
    session:Session;target:Target;close:()=>void;show:(tab:Tab,text?:string)=>void
    saved:(id:string)=>void;onMap?:(id:string)=>void
}

export const Detail = (props:Props) => {
    const {session,target,close}=props
    const {result,pending}=useQuery(session,'detail',{id:target.id})
    if(!result?.ok||!result.place) return <BottomSheet title="장소 기록" close={close}>
        {!result?<Skeleton variant={target.write?'writer':target.done?'receipt':'detail'}/>:<>
            <p role="alert">{message(result)}</p>
            <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
        </>}
    </BottomSheet>
    return <RecordView {...props} place={result.place} pending={pending} tags={result.tags??[]}/>
}

const RecordView = ({session,target,close,show,saved,onMap,place,pending,tags}:Props & {
    place:Place;pending:boolean;tags:import('../types').Tag[]
}) => {
    const {id,name,address,category,kind,canUndo,fromCandidate,live,providerId}=place
    const visited=kind==='visited'
    const manual=!live
    const kakaoUrl=providerId && /^\d+$/.test(providerId) ? 'https://place.map.kakao.com/'+providerId : null
    const [write,setWrite]=useState(!!target.write && (!target.fromPush || !place.myRated))
    const [edit,setEdit]=useState((manual && target.pin) || (target.visit && !visited) ? place : null)
    const [date,setDate]=useState<string|null>(visited?place.date:dayInKorea())
    const [confirm,setConfirm]=useState(false)
    const [undo,setUndo]=useState(false)
    const [error,setError]=useState('')
    const [uploading,setUploading]=useState(false)
    const [memo,setMemo]=useState(place.memo??'')
    const [pin,setPin]=useState<Pin|null|undefined>()
    const [pinOpen,setPinOpen]=useState(manual && target.pin)
    const {save,busy,refresh}=session
    const waiting=busy||pending||uploading
    const photos=place.photos??[]
    const imageUrl=session.api.photo??photoUrl
    const location=isLocated(place)?{latitude:place.latitude,longitude:place.longitude}:null
    const begin=(pinFirst=false)=>{
        setEdit(place);setDate(visited?place.date:dayInKorea());setError('')
        setPinOpen(manual && pinFirst);setPin(undefined);setMemo(place.memo??'')
    }
    const process=async(action:'interest'|'visit'|'undo'|'updatePlace')=>{
        setError('')
        const fields=action==='interest'?{value:true}:action==='visit'?{date:edit?date:dayInKorea()}:action==='updatePlace'
            ?{...(visited?{date}:{}),memo:memo.trim(),...(manual&&pin!==undefined?{pin}:{})}:{}
        const response=await save(action,{id,version:edit?.version??place.version,...fields})
        if(!response.ok){
            setUndo(false)
            if(response.error==='visited'){setEdit(null);refresh()}
            return setError(message(response))
        }
        if(action==='interest')show('wish','내 픽에 담았어요.')
        if(action==='undo')show(fromCandidate?'wish':'home',fromCandidate?'이전 픽을 복원했어요.':'방문 기록을 지웠어요.')
        if(action==='visit')saved(id)
        if(action==='updatePlace')setEdit(null)
    }
    const seen=usePushSeen<HTMLDivElement>(session.push,
        !edit && !write && !target.done ? detailActivity(place) : 0, id)
    const stop=()=>{setConfirm(false);setUndo(false);setEdit(null);setError('')}
    const visiting=!visited && (target.visit||kind==='legacy') && !pinOpen
    if(edit) return <BottomSheet steps={2} title={name} close={stop} busy={busy}>
        <small>{categories[category]}&ensp;{address}</small>
        {(visited||visiting)&&<VisitDate value={date} change={setDate}/>}
        {!visiting&&<>
            <label>메모<Input value={memo} maxLength={200} onChange={e=>setMemo(e.target.value)}/></label>
            {manual && <PinPicker value={pin===undefined?location:pin} onChange={setPin} expanded={pinOpen} address={address}/>}
        </>}
        {error&&<p role="alert">{error}</p>}
        {edit.version!==place.version&&<Button variant="neutral" onClick={()=>begin(pinOpen)}>최신 기록 다시 확인하기</Button>}
        <div data-sheet-actions><Button variant="primary" disabled={waiting || edit.version!==place.version ||
            ((visited||visiting)&&(date===''||!!date&&date>dayInKorea()))}
            onClick={()=>process(visiting?'visit':'updatePlace')}>{visiting?'방문 저장하기':'변경 저장하기'}</Button></div>
        {visited && (canUndo || place.myReview) && <div className={s.danger}>
            {canUndo && <Button variant="neutral" disabled={waiting} onClick={()=>setUndo(true)}>방문 취소</Button>}
            {place.myReview && <Button variant="neutral" disabled={waiting} onClick={()=>{setConfirm(true);setError('')}}>내 후기 삭제</Button>}
        </div>}
        {confirm&&<BottomSheet title="내 후기를 지울까요?" close={()=>setConfirm(false)} busy={waiting}>
            <p>둘의 후기와 평균이 다시 가려져요. 방문 기록과 장소 사진은 남지만 서로 올린 사진은 볼 수 없어요.</p>
            {error&&<p role="alert">{error}</p>}
            <Button variant="neutral" disabled={waiting} onClick={()=>setConfirm(false)}>그대로 두기</Button>
            <Button variant="neutral" disabled={waiting} onClick={async()=>{
                const response=await save('deleteReview',{id,version:place.version})
                if(response.ok)stop()
                else setError(message(response))
            }}>삭제하기</Button>
        </BottomSheet>}
        {undo&&<BottomSheet title="방문을 취소할까요?" busy={busy} close={()=>setUndo(false)}>
            <p>{fromCandidate?'홈에서 빠지고 이전 픽이 그대로 돌아와요.':'홈에서 방문 기록이 지워져요. 데이트 픽에는 추가되지 않아요.'}</p>
            <Button variant="neutral" disabled={waiting} onClick={()=>setUndo(false)}>방문 유지하기</Button>
            <Button variant="neutral" disabled={waiting} onClick={()=>process('undo')}>방문 취소하기</Button>
        </BottomSheet>}
    </BottomSheet>
    if (write && target.write && visited) return <Writer fromDetail place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>
    if (target.done && visited && !place.myRated) return <BottomSheet title="방문 기록을 남겼어요" close={close}>
        <div className={s.identity}>
            <Art category={category}/>
            <div><strong>{name}</strong><small>{formatDay(place.date)}</small></div>
        </div>
        <Button variant="primary" onClick={()=>setWrite(true)}>후기 남기기</Button>
        {write && <Writer place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>}
    </BottomSheet>
    const complete=place.myRated&&place.partnerRated&&place.average!=null
    const reading=visited && (place.myRated || place.partnerRated)
    const layout=[photos.length?s.coverSheet:'',reading?s.reading:''].filter(Boolean).join(' ')
    return <BottomSheet title={name} close={close} busy={busy||uploading} className={layout}>
        {!!photos.length&&<PhotoCarousel key={id} photos={photos} name={name} url={imageUrl}
            placeId={id} version={place.version} thumbnail={place.thumbnail} session={session} locked={waiting}/>}
        <div ref={seen} className={s.info}>
            {!!photos.length&&<div className={s.between}><h2>{name}</h2>
                {complete&&<strong><small>둘의 평균 </small><Heart size={18} fill="var(--primary)" stroke="none"/> {place.average?.toFixed(1)}</strong>}
            </div>}
            {!photos.length&&complete&&<strong>둘의 평균 ♥ {place.average?.toFixed(1)}</strong>}
            <div className={s.facts}>
                <small>{categories[category]}</small>
                {visited&&<span><CalendarDays size={15} aria-hidden/>{formatDay(place.date)}{place.visitTime && ' '+place.visitTime}</span>}
                <Button variant="neutral" disabled={waiting} onClick={()=>begin()}><Pencil size={15} aria-hidden/>수정</Button>
            </div>
            {complete && !write && <TwoLines key={place.id} session={session} place={place}/>}
            {location ? <div className={s.location}>
                <LocationPreview location={location} address={address} live={!!live} sourceUrl={kakaoUrl}
                    onExpand={onMap?()=>onMap(id):undefined}/>
                {address&&<small>{place.liveName && place.liveName!==name ? place.liveName+' ' : ''}{address}</small>}
            </div> : <div className={s.between}>
                <small>{address || '위치 미확인'}</small>
                {manual && <Button variant="neutral" className={s.link} onClick={()=>begin(true)}><MapPin size={16}/>위치 지정</Button>}
                {live && !manual && (kakaoUrl
                    ? <a className={s.link} href={kakaoUrl} target="_blank" rel="noopener noreferrer">카카오맵 열기<span className={styles.sr}>새 창</span></a>
                    : <Button variant="neutral" className={s.link} disabled={waiting} onClick={refresh}>위치 다시 확인</Button>)}
            </div>}
            {place.memo&&<p>{place.memo}</p>}
            {error&&<p role="alert">{error}</p>}
            {complete && <div tabIndex={-1} id="review-originals"/>}
            {visited?<Reviews session={session} place={place} tags={tags} waiting={waiting} write={write} setWrite={setWrite}/>
                :<>
                    {kind==='legacy'?<p>{copy.legacy}</p>:<>
                        {!place.mine&&<Button variant="neutral" disabled={waiting} onClick={()=>process('interest')}>나도 픽하기</Button>}
                        <Photos session={session} place={place} uploading={uploading} setUploading={setUploading}/>
                    </>}
                    <Button variant="primary" disabled={waiting}
                        onClick={()=>kind==='legacy'?begin():process('visit')}>다녀왔어요</Button>
                </>}
        </div>
    </BottomSheet>
}
