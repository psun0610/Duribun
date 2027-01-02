import { ErrorState } from '@/components/ui/ErrorState'
import { usePinAddress } from './hooks/usePinAddress'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { PlaceSummary } from './PlaceSummary'
import { Button, ConfirmSheet, MenuItem, MenuList, MoreButton } from '@/components/ui'
import { Input } from '@/components/ui/Field'
import { usePushSeen } from './hooks/usePushSeen'
import { detailActivity } from './utils/push.utils'
import { PlaceMeta, type DetailProps as Props } from './PlacePage'
import { flushSync } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { Skeleton } from './Skeleton'
import { LocationPreview } from './LocationPreview'
import { Trash2, Send, StickyNote, ChevronRight, Images, MapPin, Pencil, Plus, Star } from 'lucide-react'
import { type Pin, type Place } from '../types'
import { copy, categories } from './const/journal.const'
import { dayInKorea, formatVisitDay, message } from './utils/journal.utils'
import { isLocated } from './utils/map.utils'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { venueAlbum } from './utils/venueAlbum'
import { type AlbumHandle, PhotoCarousel, PhotoPlaceholder } from './PhotoCarousel'
import { Photos } from './Photos'
import { Writer } from './Writer'
import { VenueBookmark } from './pairMemory/VenueBookmark'
import marks from './pairMemory/VenueBookmark.module.scss'
import { Sharing } from './social/Discover'
import { VenueHeading } from './VenueRating'
import { History } from './VisitHistory'
import { PickSource } from './social/Discover'
import { PlacePhotoSettings, VisitPhotoManager, type PhotoTarget } from './PlacePhotoSettings'
import v from './Visits.module.scss'
import { VisitDateTime } from './VisitDate'
import { PinPicker } from './PinPicker'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'

// Reuse the resolved detail location. Retry missing coordinates only on the map.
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
        <ErrorState compact message="위치를 확인할 수 없어요." retry={()=>{setResolved(undefined);retry(n=>n+1)}}/>
        {sourceUrl && <a className={s.link} href={sourceUrl} target="_blank" rel="noopener noreferrer">카카오맵<span className={styles.sr}>새 창</span></a>}
    </>
    return <>
        <LocationPreview location={row} address={row.address || place.name} live={!!row.live} sourceUrl={sourceUrl}
            onExpand={onMap?()=>onMap(id):undefined}/>
        {row.address && <p>{row.address}</p>}
    </>
}

export const RecordView = ({notes,session,target,close,show,saved,onMap,place,pending,tags,select,onSameDay}:Props & {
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
    const [chooseVisit,setChooseVisit]=useState(false)
    const [options,more]=useState(false)
    const [sharing,share]=useState(false)
    const [mapOpen,setMapOpen]=useState(false)
    const picker=useRef<HTMLInputElement>(null)
    const [addPhotos,setAddPhotos]=useState<PhotoTarget|undefined>(()=>target.startPanel==='photos' && visited ? {id} : undefined)
    const [showReceipt,setShowReceipt]=useState(!!target.done)
    const [confirm,setConfirm]=useState(false)
    const [deleting,setDeleting]=useState<Pick<Place,'id'|'version'|'date'>|null>(null)
    const [undo,setUndo]=useState(false)
    const [error,setError]=useState('')
    const [uploading,setUploading]=useState(false)
    const [memo,setMemo]=useState(place.memo??'')
    const [pin,setPin]=useState<Pin|null|undefined>()
    const [pinOpen,setPinOpen]=useState(manual && target.pin)
    const {save,busy,refresh}=session
    const waiting=busy||pending||uploading
    const viewer=useRef<AlbumHandle>(null)
    const album=venueAlbum(place)
    const photos=album.photos
    const visitCaption=album.timeline.visits.length>1 ? <small>{formatVisitDay(place.date)}</small> : null
    const location=isLocated(place)?{latitude:place.latitude,longitude:place.longitude}:null
    const hasAddress=address && !['미상','장소 정보 확인 불가',place.region,place.userRegionCode].includes(address)
    const pinLabel=usePinAddress(session,manual && !providerId && !hasAddress ? location : null)
    const locationLabel=hasAddress ? address : pinLabel.address || (location || live ? '위치 보기' : '위치 지정')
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
        {(visited||visiting)&&<VisitDateTime time={time} onTime={setTime} value={date} change={setDate}/>}
        {!visiting&&<>
            <label>메모<Input value={memo} maxLength={200} onChange={e=>setMemo(e.target.value)}/></label>
            {manual && <PinPicker value={pin===undefined?location:pin} onChange={setPin} expanded={pinOpen} address={address}/>}
        </>}
        {error&&<p role="alert">{error}</p>}
        {edit.version!==place.version&&<Button variant="neutral" onClick={()=>begin(pinOpen)}>최신 기록 다시 확인하기</Button>}
        <BottomCTA><Button variant="primary" disabled={waiting || edit.version!==place.version ||
            ((visited||visiting)&&(date===''||!!date&&date>dayInKorea()))}
            onClick={()=>process(visiting?'visit':'updatePlace')}>{visiting?'방문 저장하기':'변경 저장하기'}</Button></BottomCTA>
        {visited && (canUndo || place.myReview) && <div className={s.danger}>
            {canUndo && <Button variant="neutral" disabled={waiting} onClick={()=>setUndo(true)}>방문 취소</Button>}
            {place.myReview && <Button variant="neutral" disabled={waiting} onClick={()=>{setConfirm(true);setError('')}}>내 후기 삭제</Button>}
        </div>}
         {confirm && <ConfirmSheet title="내 후기를 지울까요?" close={()=>setConfirm(false)} busy={waiting}
            description={place.optionalRevisit?"이 방문은 평균에서 빠져요. 상대의 후기는 계속 볼 수 있어요.":"둘의 후기와 평균이 다시 가려져요. 방문 기록과 장소 사진은 남지만 서로 올린 사진은 볼 수 없어요."}
            error={error} cancelLabel="그대로 두기" confirmLabel="삭제하기" onConfirm={async()=>{
                const response=await save('deleteReview',{id,version:place.version})
                if(response.ok)stop()
                else setError(message(response))
            }}/>}
        {undo && <ConfirmSheet title="방문을 취소할까요?" busy={waiting} close={()=>setUndo(false)}
            description={fromCandidate?'홈에서 빠지고 이전 픽이 그대로 돌아와요.':'홈에서 방문 기록이 지워져요. 데이트 픽에는 추가되지 않아요.'}
            error={error} cancelLabel="방문 유지하기" confirmLabel="방문 취소하기" onConfirm={()=>process('undo')}/>}
    </BottomSheet>
    if (write && target.write && visited) return <Writer fromDetail place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>
    if (showReceipt && visited && !place.myRated) return <BottomSheet title="방문 기록을 남겼어요" close={close}>
        <PlaceSummary variant="receipt" place={place} session={session}/>
        <BottomCTA><Button variant="primary" onClick={()=>setWrite(true)}><Star aria-hidden size={17}/>별점 남기기</Button></BottomCTA>
        <BottomCTA layout={onSameDay && place.date ? "row":"stack"} className={v.next}>
            <Button variant="neutral" onClick={()=>{setShowReceipt(false);setAddPhotos({id})}}><Images aria-hidden size={17}/>사진 추가</Button>
            {onSameDay && place.date && <Button variant="neutral" onClick={()=>onSameDay(place.date!)}>
                <Plus aria-hidden size={17}/>같은 날 장소 추가
            </Button>}
        </BottomCTA>
        {write && <Writer place={place} tags={tags} session={session} pending={waiting} close={()=>setWrite(false)}/>}
    </BottomSheet>
    const choosePhotos=()=>{
        if (album.timeline.visits.length>1) return setChooseVisit(true)
        if (waiting) return
        // Mount the existing uploader during the tap so the native picker keeps user activation.
        flushSync(()=>setAddPhotos({id}))
        picker.current?.click()
    }
    const detail = <BottomSheet pagePath={`/app/journal/place/${place.id}`} title="장소 상세" heading={visited ? <VenueHeading name={name} category={categories[category]}/> : name} fullMobile={visited} close={close} busy={busy||uploading} className={v.detail}
        headerAction={<div className={marks.actions}><VenueBookmark session={session} place={place}/><MoreButton variant="ghost" aria-label="장소 관리" aria-haspopup="dialog" aria-expanded={options} disabled={waiting}
            onClick={()=>more(!options)} iconSize={20}/></div>}>
        <div ref={seen} className={v.place}>
            {visited ? <div className={v.visitMeta}>
                <Button variant="custom" disabled={!location && !live && waiting}
                    aria-expanded={location || live ? mapOpen : undefined}
                    onClick={()=>location || live ? setMapOpen(!mapOpen) : begin(true)}>
                    <MapPin size={15} aria-hidden/>
                    <span>{locationLabel}</span>
                </Button>
            </div> : <div className={v.meta}>
                <PlaceMeta place={place}/>
                {location || live ? <Button variant="ghost" aria-expanded={mapOpen} onClick={()=>setMapOpen(!mapOpen)}>
                    <MapPin size={16} aria-hidden/>지도
                </Button> : <Button variant="ghost" onClick={()=>begin(true)}><MapPin size={15} aria-hidden/>위치 지정</Button>}
            </div>}
            {(location || live) && mapOpen && <div className={s.location}>
                <DetailMap key={providerId || id} session={session} place={place} sourceUrl={kakaoUrl} onMap={onMap}/>
            </div>}
            {!visited && <PickSource session={session} placeId={place.id}/>}
            {photos.length ? <PhotoCarousel manage={setAddPhotos} key={id} place={place} album={album} viewer={viewer} session={session} locked={waiting}
                add={visited?choosePhotos:undefined}/>
                : visited && <PhotoPlaceholder items={[place]} session={session} locked={waiting} add={choosePhotos}/>}
            {error&&<p role="alert">{error}</p>}
            {visited?<>
                {place.date && notes?.[place.date]?.title && <h3 className={v.caption}>{notes[place.date].title}</h3>}
                <History album={album} openPhoto={id=>viewer.current?.open(id)} session={session} place={place} tags={tags} waiting={waiting} select={select} write={()=>setWrite(true)}/>
                {place.memo && <Button variant="ghost" className={v.memo} onClick={()=>begin()} disabled={waiting}>
                    <Pencil size={16} aria-hidden/><span>{place.memo}</span><ChevronRight size={16} aria-hidden/>
                </Button>}
                {sharing && <Sharing session={session} close={()=>share(false)} placeId={place.id}/>}

            </>:<>
                {place.memo && <p>{place.memo}</p>}
                {kind==='legacy'?<p>{copy.legacy}</p>:<>
                    {!place.mine&&<Button variant="neutral" disabled={waiting} onClick={()=>process('interest')}>나도 픽하기</Button>}
                    <Photos session={session} place={place} uploading={uploading} setUploading={setUploading}/>
                </>}
                <BottomCTA><Button variant="primary" disabled={waiting}
                    onClick={()=>kind==='legacy'?begin():process('visit')}>다녀왔어요</Button></BottomCTA>
            </>}
        </div>
        {editor}
    </BottomSheet>
    // A directly opened editor mounts in the same commit as the detail.
    // Siblings call showModal in visual order. Nested dialogs would open child first.
    return <>
        {detail}
        {options && <BottomSheet title="장소 관리" placement="bottom" close={()=>more(false)} busy={waiting}>
            <MenuList>
                {visited && <MenuItem icon={<Images aria-hidden/>} label="사진 관리" disabled={waiting}
                    onClick={()=>{more(false);if(album.timeline.visits.length>1)setChooseVisit(true);else setAddPhotos({id})}}/>}
                <MenuItem icon={<Pencil aria-hidden/>} label={visited?'방문 수정':'수정'} disabled={waiting} onClick={()=>{more(false);begin()}}>{visitCaption}</MenuItem>
                {visited && !place.memo && <MenuItem icon={<StickyNote aria-hidden/>} label="둘만의 메모 남기기" onClick={()=>{more(false);begin()}}>{visitCaption}</MenuItem>}
                {place.myRated && place.partnerRated && place.myReview && place.partnerReview &&
                    <MenuItem icon={<Send aria-hidden/>} label="추천 카드 미리보기" onClick={()=>{more(false);share(true)}}/>}
                {visited && <MenuItem data-danger="true" icon={<Trash2 aria-hidden/>} label="방문 기록 삭제" disabled={waiting}
                    onClick={()=>{more(false);setError('');setDeleting({id,version:place.version,date:place.date})}}>{visitCaption}</MenuItem>}
            </MenuList>
        </BottomSheet>}
        {visited && deleting?.id===id && <ConfirmSheet title="방문 기록을 삭제할까요?" busy={waiting}
            description={(deleting.date ? deleting.date+' ' : '')+name+' 방문 기록과 두 사람의 후기, 사진, 메모가 함께 삭제돼요. 삭제한 기록은 복구할 수 없어요.'}
            error={error} close={()=>{setDeleting(null);setError('')}} cancelLabel="취소" confirmLabel="삭제하기"
            onConfirm={async()=>{
                const response=await save('deleteVisit',{id,version:deleting.version})
                if(response.ok)show('home','방문 기록을 삭제했어요.')
                else setError(message(response))
            }}/>}
        {visited && write && <Writer place={place} tags={tags} session={session} close={()=>setWrite(false)} pending={waiting}/>}
        {chooseVisit && <BottomSheet title="어느 방문의 사진을 관리할까요?" close={()=>setChooseVisit(false)}>
            <MenuList>{album.timeline.visits.map(visit=><MenuItem key={visit.id} icon={<Images aria-hidden/>}
                label={formatVisitDay(visit.date)} onClick={()=>{setChooseVisit(false);setAddPhotos({id:visit.id})}}>
                <small>사진 {album.visits.get(visit.id)?.length??0}장</small>
            </MenuItem>)}</MenuList>
        </BottomSheet>}
        {addPhotos && (addPhotos.id===place.id
            ? <PlacePhotoSettings initialPhoto={addPhotos.photoId} picker={picker} place={place} session={session} close={()=>setAddPhotos(undefined)}/>
            : <VisitPhotoManager target={addPhotos} session={session} close={()=>setAddPhotos(undefined)}/>)}
    </>
}
