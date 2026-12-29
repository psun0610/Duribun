import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { usePushSeen } from './hooks/usePushSeen'
import { detailActivity } from './utils/push.utils'
import { placeLoading } from './PageLoading'
import { useEffect, useState } from 'react'
import { Skeleton } from './Skeleton'
import { LocationPreview } from './LocationPreview'
import { Ellipsis, Send, ChevronRight, Images, MapPin, Pencil, Plus, Star } from 'lucide-react'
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
import { ReviewBookmark } from './pairMemory/ReviewBookmark'
import { Sharing } from './social/Discover'
import { Reviews } from './Reviews'
import { History } from './VisitHistory'
import { PickSource } from './social/Discover'
import { PlacePhotoSettings } from './PlacePhotoSettings'
import v from './Visits.module.scss'
import { VisitDate } from './VisitDate'
import { PinPicker } from './PinPicker'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'

interface Props {
    session:Session;target:Target;close:()=>void;show:(tab:Tab,text?:string)=>void
    onSameDay?:(date:string)=>void
    saved:(id:string)=>void;onMap?:(id:string)=>void
}

export const Detail = (props:Props) => {
    const {session,target,close}=props
    const [selected,select]=useState(target.id)
    const {result,pending}=useQuery(session,'detail',{id:selected})
    const loading=placeLoading(selected===target.id?target:{id:selected})
    if(!result?.ok||!result.place) return <BottomSheet pagePath={loading.pagePath} title={loading.title} close={close}>
        {!result?<Skeleton variant={loading.variant}/>:<>
            <p role="alert">{message(result)}</p>
            <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
        </>}
    </BottomSheet>
    return <RecordView {...props} key={selected} select={select} target={selected===target.id?target:{id:selected}} place={result.place} pending={pending} tags={result.tags??[]}/>
}

// Only mount the location request while the user is looking at this map.
function DetailMap({session,place,sourceUrl,onMap}:Pick<Props,'session'|'onMap'> & {
    place:Place; sourceUrl:string|null
}) {
    const {api,check}=session
    const {id,providerId}=place
    const located=isLocated(place)
    const [resolved,setResolved]=useState<Place|null>()
    const [attempt,retry]=useState(0)
    useEffect(()=>{
        if(located)return
        let current=true
        const frame=requestAnimationFrame(()=>{
            void api.run('detail',{id,location:true}).then(response=>{
                if(!current)return
                const result=check(response)
                const row=result.place
                setResolved(result.ok && row && row.id===id && row.providerId===providerId && isLocated(row) ? row : null)
            }).catch(()=>{if(current)setResolved(null)})
        })
        return ()=>{current=false;cancelAnimationFrame(frame)}
    },[api,check,id,providerId,located,attempt])
    const row=located ? place : resolved
    if(row===undefined)return <Skeleton variant="location" label="위치 확인 중"/>
    if(!row || !isLocated(row))return <>
        <p role="alert">위치를 확인할 수 없어요.</p>
        <Button variant="neutral" onClick={()=>{setResolved(undefined);retry(n=>n+1)}}>다시 시도</Button>
        {sourceUrl && <a className={s.link} href={sourceUrl} target="_blank" rel="noopener noreferrer">카카오맵<span className={styles.sr}>새 창</span></a>}
    </>
    return <>
        <LocationPreview location={row} address={row.address || place.name} live={!!row.live} sourceUrl={sourceUrl}
            onExpand={onMap?()=>onMap(id):undefined}/>
        {row.address && <p>{row.address}</p>}
    </>
}

const RecordView = ({session,target,close,show,saved,onMap,place,pending,tags,select,onSameDay}:Props & {
    select:(id:string)=>void;
    place:Place;pending:boolean;tags:import('../types').Tag[]
}) => {
    const {id,name,address,category,kind,canUndo,fromCandidate,live,providerId}=place
    const visited=kind==='visited'
    const manual=!live
    const kakaoUrl=providerId && /^\d+$/.test(providerId) ? 'https://place.map.kakao.com/'+providerId : null
    const [write,setWrite]=useState(target.startPanel==='write' || !!target.write && (!target.fromPush || !place.myRated))
    const [edit,setEdit]=useState((manual && target.pin) || (target.visit && !visited) ? place : null)
    const [date,setDate]=useState<string|null>(visited ? place.date : target.visitDraft ? target.visitDraft.date : dayInKorea())
    const [time,setTime]=useState(visited ? place.visitTime ?? '' : target.visitDraft?.time ?? '')
    const [options,more]=useState(false)
    const [sharing,share]=useState(false)
    const [mapOpen,setMapOpen]=useState(false)
    const [addPhotos,setAddPhotos]=useState(()=>target.startPanel==='photos' && visited)
    const [showReceipt,setShowReceipt]=useState(!!target.done)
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
        setTime(place.visitTime ?? '');setEdit(place);setDate(visited?place.date:dayInKorea());setError('')
        setPinOpen(manual && pinFirst);setPin(undefined);setMemo(place.memo??'')
    }
    const process=async(action:'interest'|'visit'|'undo'|'updatePlace')=>{
        setError('')
        const fields=action==='interest'?{value:true}:action==='visit'?{date:edit?date:dayInKorea(),...(edit && date && time ? {visitTime:time}:{})}:action==='updatePlace'
            ?{...(visited?{date,visitTime:date && time ? time : null}:{}),memo:memo.trim(),...(manual&&pin!==undefined?{pin}:{})}:{}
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
    const editor=edit && <BottomSheet title={name} close={stop} busy={busy}>
        <small>{categories[category]}&ensp;{address}</small>
        {(visited||visiting)&&<VisitDate value={date} change={setDate}/>}
        {(visited||visiting) && date && <label>시간<Input value={time} type="time" onChange={e=>setTime(e.target.value)}/></label>}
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
    if (showReceipt && visited && !place.myRated) return <BottomSheet title="방문 기록을 남겼어요" close={close}>
        <div className={s.identity}>
            <Art category={category}/>
            <div><strong>{name}</strong><small>{formatDay(place.date)}</small></div>
        </div>
        <Button variant="primary" onClick={()=>setWrite(true)}><Star aria-hidden size={17}/>별점 남기기</Button>
        <div className={v.next}>
            <Button variant="neutral" onClick={()=>{setShowReceipt(false);setAddPhotos(true)}}><Images aria-hidden size={17}/>사진 추가</Button>
            {onSameDay && place.date && <Button variant="neutral" onClick={()=>onSameDay(place.date!)}>
                <Plus aria-hidden size={17}/>같은 날 장소 추가
            </Button>}
        </div>
        {write && <Writer place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>}
    </BottomSheet>
    const showPhotos=()=>setAddPhotos(true)
    return <BottomSheet pagePath={`/app/journal/place/${place.id}`} title="장소 상세" heading={name} fullMobile={visited && (place.myRated || place.partnerRated)} close={close} busy={busy||uploading} className={v.detail}
        headerAction={<Button variant="ghost" aria-label="장소 관리" aria-expanded={options} disabled={waiting}
            onClick={()=>more(!options)}><Ellipsis size={20} aria-hidden/></Button>}>
        <div ref={seen} className={v.place}>
            {options && <div className={v.tools}>
                <Button variant="ghost" onClick={()=>{more(false);begin()}} disabled={waiting}><Pencil size={16} aria-hidden/>{visited?'방문 수정':'수정'}</Button>
                {visited && !place.memo && <Button variant="ghost" onClick={()=>{more(false);begin()}}>둘만의 메모 남기기</Button>}
                <ReviewBookmark session={session} place={place}/>
                {place.myRated && place.partnerRated && place.myReview && place.partnerReview &&
                    <Button variant="ghost" onClick={()=>{more(false);share(true)}}><Send size={16} aria-hidden/>추천 카드 미리보기</Button>}
            </div>}
            <div className={v.meta}>
                <div>{visited && <span>{formatDay(place.date)}{place.visitTime && ' '+place.visitTime}</span>}
                    <span>{categories[category]} {place.region}</span></div>
                {location || live ? <Button variant="ghost" aria-expanded={mapOpen} onClick={()=>setMapOpen(!mapOpen)}>
                    <MapPin size={16} aria-hidden/>지도
                </Button> : <Button variant="ghost" onClick={()=>begin(true)}><MapPin size={15} aria-hidden/>위치 지정</Button>}
            </div>
            {(location || live) && mapOpen && <div className={s.location}>
                <DetailMap key={providerId || id} session={session} place={place} sourceUrl={kakaoUrl} onMap={onMap}/>
            </div>}
            {!visited && <PickSource session={session} placeId={place.id}/>}
            {!!photos.length&&<PhotoCarousel key={id} photos={photos} name={name} url={imageUrl}
                manage={visited?showPhotos:undefined}
                placeId={id} version={place.version} thumbnail={place.thumbnail} session={session} locked={waiting}/>}
            {error&&<p role="alert">{error}</p>}
            {visited?<>
                <Reviews session={session} place={place} tags={tags} waiting={waiting} write={write} setWrite={setWrite}/>
                {place.memo && <Button variant="ghost" className={v.memo} onClick={()=>begin()} disabled={waiting}>
                    <Pencil size={16} aria-hidden/><span>{place.memo}</span><ChevronRight size={16} aria-hidden/>
                </Button>}
                {sharing && <Sharing session={session} close={()=>share(false)} placeId={place.id}/>}
                <History photoAction={!photos.length ? showPhotos : undefined} session={session} place={place} waiting={waiting} select={select} saved={saved}/>
            </>:<>
                {place.memo && <p>{place.memo}</p>}
                {kind==='legacy'?<p>{copy.legacy}</p>:<>
                    {!place.mine&&<Button variant="neutral" disabled={waiting} onClick={()=>process('interest')}>나도 픽하기</Button>}
                    <Photos session={session} place={place} uploading={uploading} setUploading={setUploading}/>
                </>}
                <Button variant="primary" disabled={waiting}
                    onClick={()=>kind==='legacy'?begin():process('visit')}>다녀왔어요</Button>
            </>}
        </div>
        {editor}
        {addPhotos && <PlacePhotoSettings place={place} session={session} close={()=>setAddPhotos(false)}/>}
    </BottomSheet>
}
