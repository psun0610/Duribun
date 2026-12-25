import { useState } from 'react'
import Image from 'next/image'
import { CalendarDays, ExternalLink, Heart, Images, MapPin, Pencil } from 'lucide-react'
import { photoUrl, type Pin, type Place } from '../types'
import type { Session, Tab, Target } from './types/ui.types'
import { copy, categories } from './const/journal.const'
import { dayInKorea, message, formatDay } from './utils/journal.utils'
import { isLocated } from './utils/map.utils'
import { useQuery } from './hooks/useJournal'
import { Modal } from './Modal'
import { Art } from './Art'
import { Gallery } from './Gallery'
import { Photos } from './Photos'
import { Writer } from './Writer'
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
    if(!result?.ok||!result.place) return <Modal title="장소 기록" close={close}>
        {!result?<p role="status">{copy.loading}</p>:<>
            <p role="alert">{message(result)}</p>
            <button onClick={session.refresh}>다시 불러오기</button>
        </>}
    </Modal>
    return <RecordView {...props} place={result.place} pending={pending} tags={result.tags??[]}/>
}

const RecordView = ({session,target,close,show,saved,onMap,place,pending,tags}:Props & {
    place:Place;pending:boolean;tags:import('../types').Tag[]
}) => {
    const {id,name,address,category,kind,canUndo,fromCandidate,live,providerId}=place
    const visited=kind==='visited'
    const manual=!live
    const kakaoUrl=providerId && /^\d+$/.test(providerId) ? 'https://place.map.kakao.com/'+providerId : null
    const [write,setWrite]=useState(!!target.write)
    const [edit,setEdit]=useState((manual && target.pin) || (target.visit && !visited) ? place : null)
    const [date,setDate]=useState<string|null>(visited?place.date:dayInKorea())
    const [confirm,setConfirm]=useState(false)
    const [undo,setUndo]=useState(false)
    const [error,setError]=useState('')
    const [uploading,setUploading]=useState(false)
    const [memo,setMemo]=useState(place.memo??'')
    const [pin,setPin]=useState<Pin|null|undefined>()
    const [pinOpen,setPinOpen]=useState(manual && target.pin)
    const [index,view]=useState<number>()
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
    const stop=()=>{setUndo(false);setEdit(null);setError('')}
    const visiting=!visited && (target.visit||kind==='legacy') && !pinOpen
    if(edit) return <Modal title={name} close={stop} busy={busy}>
        <small>{categories[category]}&ensp;{address}</small>
        {(visited||visiting)&&<VisitDate value={date} change={setDate}/>}
        {!visiting&&<>
            <label>메모<input value={memo} maxLength={200} onChange={e=>setMemo(e.target.value)}/></label>
            {manual && <PinPicker value={pin===undefined?location:pin} onChange={setPin} expanded={pinOpen} address={address}/>}
        </>}
        {error&&<p role="alert">{error}</p>}
        {edit.version!==place.version&&<button onClick={()=>begin(pinOpen)}>최신 기록 다시 확인하기</button>}
        <button className={styles.primary} disabled={waiting || edit.version!==place.version ||
            ((visited||visiting)&&(date===''||!!date&&date>dayInKorea()))}
            onClick={()=>process(visiting?'visit':'updatePlace')}>{busy?copy.busy:visiting?'방문 저장하기':'변경 저장하기'}</button>
        {visited&&(canUndo?<button onClick={()=>setUndo(true)}>방문 취소하기</button>
            :<p>방문 후 사진이나 후기가 있어 방문을 취소할 수 없어요.</p>)}
        <button disabled={waiting} onClick={stop}>취소</button>
        {undo&&<Modal title="방문을 취소할까요?" busy={busy} close={()=>setUndo(false)}>
            <p>{fromCandidate?'홈에서 빠지고 이전 픽이 그대로 돌아와요.':'홈에서 방문 기록이 지워져요. 데이트 픽에는 추가되지 않아요.'}</p>
            <button disabled={waiting} onClick={()=>setUndo(false)}>방문 유지하기</button>
            <button disabled={waiting} onClick={()=>process('undo')}>방문 취소하기</button>
        </Modal>}
    </Modal>
    if (write && target.write && visited) return <Writer place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>
    if (target.done && visited && !place.myRated) return <Modal title="방문 기록을 남겼어요" close={close}>
        <div className={s.identity}>
            <Art category={category}/>
            <div><strong>{name}</strong><small>{formatDay(place.date)}</small></div>
        </div>
        <button className={styles.primary} onClick={()=>setWrite(true)}>후기 남기기</button>
        {write && <Writer place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>}
    </Modal>
    const complete=place.myRated&&place.partnerRated&&place.average!=null
    return <Modal title={name} close={close} busy={busy||uploading} className={photos.length?s.coverSheet:undefined}>
        {!!photos.length&&<div className={s.hero}>
            <button className={s.cover} onClick={()=>view(0)} aria-label={'사진 크게 보기 '+photos.length+'장'}>
                <Image src={imageUrl(photos[0].path)} fill unoptimized alt={name}/>
                <span><Images size={18}/> {photos.length}</span>
            </button>
            {visited&&<button className={s.day} onClick={()=>begin()}><CalendarDays size={16}/>{formatDay(place.date)} <Pencil size={13}/></button>}
        </div>}
        <div className={s.info}>
            {!!photos.length&&<div className={s.between}><h2>{name}</h2>
                {complete&&<strong><small>둘의 평균 </small><Heart size={18} fill="#ff6b9d" stroke="none"/> {place.average?.toFixed(1)}</strong>}
            </div>}
            {!photos.length&&complete&&<strong>둘의 평균 ♥ {place.average?.toFixed(1)}</strong>}
            <div className={s.between}>
                <small>{categories[category]}&ensp;{address}</small>
                {location && onMap
                    ? <button className={s.link} onClick={()=>onMap(id)}><MapPin size={16}/>지도 보기</button>
                    : manual && <button className={s.link} onClick={()=>begin(true)}><MapPin size={16}/>위치 지정</button>}
            </div>
            {(live || kakaoUrl) && <div className={s.between}>
                {live && <small>{location ? '카카오맵에서 확인한 위치예요.'
                    : providerId ? '지금은 카카오맵에서 장소 정보와 위치를 확인할 수 없어요.'
                    : '지금은 카카오맵에서 위치를 확인할 수 없어요.'}</small>}
                {kakaoUrl && <a className={s.link} href={kakaoUrl} target="_blank" rel="noopener noreferrer">
                    카카오맵에서 보기 <ExternalLink size={14} aria-hidden/><span className={styles.sr}>새 창</span>
                </a>}
            </div>}
            {visited&&!photos.length&&<button className={s.link} onClick={()=>begin()}>{formatDay(place.date)} <Pencil size={14}/></button>}
            {place.memo&&<p>{place.memo}</p>}
            {error&&<p role="alert">{error}</p>}
            {visited?<Reviews session={session} place={place} tags={tags} waiting={waiting} write={write} setWrite={setWrite} view={view}/>
                :<>
                    {kind==='legacy'?<p>{copy.legacy}</p>:<>
                        {!place.mine&&<button disabled={waiting} onClick={()=>process('interest')}>나도 픽하기</button>}
                        <Photos session={session} place={place} uploading={uploading} setUploading={setUploading}/>
                    </>}
                    <button className={styles.primary} disabled={waiting}
                        onClick={()=>kind==='legacy'?begin():process('visit')}>다녀왔어요</button>
                </>}
            <details className={s.manage}>
                <summary>기록 관리</summary>
                <button onClick={()=>begin()} disabled={waiting}>{visited?'방문 정보 수정 또는 방문 취소':manual?'메모와 위치 수정':'메모 수정'}</button>
                {place.myReview&&<button disabled={waiting} onClick={()=>{setConfirm(true);setError('')}}>내 후기 삭제</button>}
                <button onClick={refresh} disabled={waiting}>새로고침</button>
            </details>
        </div>
        {confirm&&<Modal title="내 후기를 지울까요?" close={()=>setConfirm(false)} busy={waiting}>
            <p>서로의 사진과 후기, 평균이 다시 가려져요. 방문과 사진은 삭제되지 않아요.</p>
            {error&&<p role="alert">{error}</p>}
            <button disabled={waiting} onClick={()=>setConfirm(false)}>그대로 두기</button>
            <button disabled={waiting} onClick={async()=>{
                const response=await save('deleteReview',{id,version:place.version})
                if(response.ok)setConfirm(false)
                else setError(message(response))
            }}>삭제하기</button>
        </Modal>}
        {index!==undefined&&<Gallery photos={photos} initial={index} url={imageUrl} close={()=>view(undefined)}/>}
    </Modal>
}
