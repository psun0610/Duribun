'use client'

import Image from 'next/image'
import { useId, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Footprints, Heart, Info, Map as AtlasIcon, MapPin, Plus, SlidersHorizontal, Sparkle } from 'lucide-react'
import 'maplibre-gl/dist/maplibre-gl.css'

import { photoUrl, type Place } from '../types'
import { Art } from './Art'
import { Duri } from './Duri'
import { MapFailure, MapSurface } from './MapSurface'
import { Modal } from './Modal'
import type { MapViewProps, PlaceCardProps } from './types/ui.types'
import type { Marker } from './types/map.types'
import { REGION_NAMES } from './const/map.const'
import { STAMPS } from './const/journal.const'
import { dayInKorea, formatDay, reviewStatus } from './utils/journal.utils'
import { district, homeStops, isLocated, regionOf, visitsByDate } from './utils/map.utils'
import { useMap } from './hooks/useMap'
import { useWalk } from './hooks/useWalk'
import s from './MapView.module.scss'

export { Duri } from './Duri'
export { PinPicker } from './PinPicker'

const Thumb = ({place,session}:PlaceCardProps) => {
    const [broken,setBroken] = useState('')
    const path=place.thumbnail
    if (!path || path===broken) return <Art category={place.category}/>
    return <Image src={(session.api.photo ?? photoUrl)(path,true)} alt="" width={96} height={96}
        unoptimized onError={()=>setBroken(path)}/>
}

const PhotoPin = ({marker,session,current,select,atlas}: {
    marker:Marker; session:MapViewProps['session']; current?:string; select:()=>void; atlas?:boolean
}) => {
    const {places,region,x,y} = marker
    const first=places[0]
    const isGroup=places.length>1
    return <button type="button" className={s.pin} data-region={!!region}
        data-selected={current===first.id} onClick={select}
        data-lng={atlas?first.longitude:undefined} data-lat={atlas?first.latitude:undefined}
        style={atlas?{translate:x+'px '+y+'px'}:{left:x,top:y}}
        aria-label={region || isGroup?(region || '모인 핀')+' '+places.length+'곳 보기':first.name+' 상세 보기'}>
        <Thumb session={session} place={first}/>
        {region?<span>{region} {places.length}</span>:isGroup && <b>{places.length}</b>}
    </button>
}

const Stop = ({session,place,onOpen}:PlaceCardProps & Pick<MapViewProps,'onOpen'>) =>
    <button type="button" className={s.stop} onClick={()=>onOpen(place.id)}>
        <Thumb session={session} place={place}/>
        <span><strong>{place.name}</strong><small>
            {place.kind==='candidate'?'데이트 픽':formatDay(place.date).replace(/^\d{4}년 /,'')}
        </small></span>
        <ChevronRight size={15}/>
    </button>

const HomeMap = ({session,places,onOpen,onMap,onPin,onGrowth,onSettings,walking}:MapViewProps) => {
    const {latest,pins}=homeStops(places,dayInKorea())
    const region=latest?regionOf(latest):''
    const map=useMap({mode:'home',pins,region})
    const [chosen,setChosen]=useState<{latest:string;id:string}>()
    const hasWalk=walking && pins.length>0
    const gestureHelp=useId()
    const {mascot,note,stop:walkStop,call}=useWalk(map.pins,map.viewport?.height ?? 0,hasWalk)
    if (!latest) return <button type="button" className={s.empty} onClick={()=>onMap()}>
        <AtlasIcon size={19}/>전국 지도에서 발자국 보기
    </button>
    const selected=hasWalk ? walkStop : chosen?.latest===latest.id ? chosen.id : latest.id
    const current=pins.find(p=>p.id===selected) ?? latest
    const location=[regionOf(current),district(current)].filter(Boolean).join(' ') || '최근 방문'
    const openStop=(marker:Marker)=>{
        const id=marker.places[0].id
        if (hasWalk) call(marker,id)
        setChosen({latest:latest.id,id})
        onOpen(id)
    }
    return <section className={s.home} aria-label="최근 방문">
        <div className={s.cover}>
            <MapSurface map={map} home onTap={hasWalk?call:undefined}>
                {hasWalk && <svg className={s.stamp} viewBox="0 0 105 111" aria-hidden="true">
                    {region==='서울' && <>
                        <path d="M-4 117Q38 36 94 117" fill="#93bc78"/>
                        <g transform="translate(39 8)" stroke="#56716d" strokeWidth={2} fill="#fffdf7">
                            <path d="M-3 82L0 28L4 82"/><path d="M0 24V1"/><path stroke="#df6642" d="M0 2v6m0 4v5"/>
                            <rect x="-7" y="24" width="14" height="11"/><path d="M-9 29H9M-10 35H10"/>
                        </g>
                    </>}
                    {[[12,92],[23,104],[48,95],[59,102],[70,105],[3,80],[30,92]].map(([x,y],i)=>
                        <g key={x} transform={'translate('+x+' '+y+')'}>
                            <path d="M0 0V-14" stroke="#986739" strokeWidth={3}/>
                            <path d="M-11-16C-10-23-5-39 1-39S14-18 10-13Q1-2-11-16" fill={['#6c9c54','#3e8e61','#68994d'][i%3]}/>
                            <ellipse cx="-3" cy="-26" rx="6" ry="10" fill="#c2e884" opacity=".55"/>
                        </g>)}
                </svg>}
                {map.pins.map(marker=><PhotoPin key={marker.places[0].id} marker={marker} session={session}
                    current={current.id} select={()=>openStop(marker)}/>)}
                {hasWalk && map.pins.length>0 && <>
                    <button type="button" ref={mascot} className={s.walker}
                        aria-label="두리 쓰다듬기" aria-keyshortcuts="ArrowLeft ArrowRight"
                        aria-describedby={gestureHelp}>
                        <Duri count={places.length} pose={STAMPS[current.category][1]}/>
                        <span className={s.sparks} aria-hidden="true">
                            <Heart size={16}/><Sparkle size={13}/><Heart size={11}/>
                        </span>
                    </button>
                    <span id={gestureHelp} hidden>누르면 인사하고, 문지르거나 좌우 방향키를 누르면 두리가 좋아해요.</span>
                    <span ref={note} role="status" aria-atomic="true" className={s.note}/>
                </>}
                {(!latest.live || pins.length>0) && <button type="button" className={s.region} onClick={()=>onMap(current.id)}
                    aria-label={location+' 지도 보기'}><MapPin size={16}/><span>{location}</span><ChevronRight size={14}/></button>}
                <button type="button" className={s.nation} onClick={()=>onMap()}><AtlasIcon size={16}/>전국 지도</button>
                {!pins.length && <button type="button" className={s.missing} onClick={()=>latest.live?onOpen(latest.id):onPin(latest.id)}>
                    <MapPin size={16}/>위치 미확인&ensp;{latest.live?'상세 보기':'위치 지정'}
                </button>}
            </MapSurface>
        </div>
        <div className={s.meta}>
            <Stop place={current} session={session} onOpen={onOpen}/>
            <div className={s.mapActions}>
                <button type="button" className={s.growth} onClick={onGrowth}><Footprints size={17}/>성장 보기</button>
                <button type="button" aria-label="홈 지도 설정" onClick={onSettings}><SlidersHorizontal size={19}/></button>
            </div>
        </div>
        <MapFailure map={map}/>
    </section>
}

const PlaceRow = ({place,session,onOpen,onPin}:PlaceCardProps & Pick<MapViewProps,'onOpen'|'onPin'>) => {
    const both=place.myRated && place.partnerRated
    const rating=both?place.average:place.myRated?place.myRating:null
    const {self,partner}=session.state
    return <article className={s.row}>
        <button type="button" onClick={()=>onOpen(place.id)}>
            <Thumb session={session} place={place}/>
            <span>
                <strong>{place.name}
                    {rating!=null && <b>{!both && '내 별점 '}<Heart size={15} aria-hidden/>{rating.toFixed(1)}</b>}
                </strong>
                <small>{[regionOf(place),district(place)].filter(Boolean).join(' ') || place.address}
                    &ensp;{formatDay(place.date).replace(/^\d{4}년 /,'')}</small>
                {place.myRated && (place.preview || place.myReview?.comment) && <span><b>{self?.displayName ?? '나'}</b> {place.preview || place.myReview?.comment}</span>}
                {both && (place.partnerPreview || place.partnerReview?.comment) && <span><b>{partner?.displayName ?? '상대'}</b> {place.partnerPreview || place.partnerReview?.comment}</span>}
                {!both && <small>{reviewStatus(place)}</small>}
            </span>
            <ChevronRight size={14}/>
        </button>
        {!isLocated(place) && <button type="button" onClick={()=>place.live?onOpen(place.id):onPin(place.id)}>
            <MapPin size={15}/>위치 미확인&ensp;{place.live?'상세 보기':'위치 지정'}
        </button>}
    </article>
}

const Atlas = (props:MapViewProps) => {
    const {session,places,onMap,onOpen,onAdd,onPin,onGrowth,focusId}=props
    const reset=props.resetIndex ?? 0
    const [saved,setFilter]=useState({region:'',town:'',reset})
    const filter=saved.reset===reset?saved:{region:'',town:''}
    const [sheet,setSheet]=useState<'help'|'regions'|string[]>()
    const visits=visitsByDate(places)
    const target=places.find(p=>p.id===focusId)
    const focus=target && isLocated(target)?target:undefined
    const region=target?regionOf(target):filter.region
    const all=region?visits.filter(p=>regionOf(p)===region):visits
    const town=target?district(target):filter.town
    const list=town?all.filter(p=>district(p)===town):all
    const pins=list.filter(isLocated).filter(p=>p.id!==focus?.id)
    if (focus) pins.unshift(focus)
    const map=useMap({mode:'map',region,pins,focus,reset})
    const regions=[...new Set(visits.map(regionOf).filter(Boolean))]
    const towns=[...new Set(all.map(district).filter(Boolean))]
    const choose=(region:string,town='')=>{
        setSheet(undefined)
        setFilter({region,town,reset:reset+(focusId?1:0)})
        if (focusId) onMap()
    }
    const returnToMap=()=>{
        map.restore()
        choose(filter.region,filter.town)
    }
    const select=(marker:Marker)=>{
        if (marker.region) choose(marker.region)
        else if (marker.places.length>1) setSheet(marker.places.map(p=>p.id))
        else onOpen(marker.places[0].id)
    }
    const close=()=>setSheet(undefined)
    const row=(place:Place)=><PlaceRow key={place.id} place={place} session={session}
        onOpen={id=>{close();onOpen(id)}} onPin={onPin}/>
    return <section className={s.atlas}>
        <div>
            <div className={s.frame}>
                <MapSurface map={map}>
                    {map.pins.map(marker=><PhotoPin key={marker.places[0].id} marker={marker} session={session}
                        atlas current={focus?.id} select={()=>select(marker)}/>)}
                    <div className={s.tools}>
                        {target && <button type="button" aria-label="이전 지도" onClick={returnToMap}><ChevronLeft size={18}/></button>}
                        <button type="button" onClick={()=>setSheet('regions')}>{region || '전국'}<ChevronDown size={16}/></button>
                    </div>
                    <button type="button" aria-label="지도 안내" className={s.help} onClick={()=>setSheet('help')}><Info size={17}/></button>
                    {target?<div className={s.focus}><Stop place={target} session={session} onOpen={onOpen}/></div>:
                        <button type="button" className={s.mapGrow} onClick={onGrowth}><Footprints size={17}/>성장 보기</button>}
                </MapSurface>
            </div>
            <MapFailure map={map}/>
        </div>
        <div className={s.places}>
            <div className={s.heading}>
                <h2>{town || region || '전국'} 발자국 <small>{!region && regions.length+'개 지역\u2002'}{list.length}곳</small></h2>
                <button type="button" onClick={onAdd}><Plus size={16}/>기록</button>
            </div>
            <div className={s.filters}>
                <button type="button" aria-pressed={!region} onClick={()=>choose('')}>전국</button>
                {region?<button type="button" aria-pressed={!town} onClick={()=>choose(region)}>{region} 전체</button>:
                    regions.slice(0,3).map(name=><button type="button" key={name} onClick={()=>choose(name)}>{name}</button>)}
                {region && towns.map(name=><button type="button" key={name} aria-pressed={name===town}
                    onClick={()=>choose(region,name)}>{name}</button>)}
                <button type="button" onClick={()=>setSheet('regions')}>지역 선택<ChevronDown size={15}/></button>
            </div>
            {list.map(row)}
            {!list.length && <p>아직 다녀온 곳이 없어요.</p>}
        </div>
        {sheet==='regions' && <Modal title="지역 선택" close={close}>
            <div className={s.regions}>
                {['',...REGION_NAMES].map(name=><button type="button" key={name} aria-pressed={name===region}
                    onClick={()=>choose(name)}>{name || '전국'}<small>
                        {name?visits.filter(p=>regionOf(p)===name).length:visits.length}곳
                    </small></button>)}
            </div>
        </Modal>}
        {sheet==='help' && <Modal title="둘의 지도" close={close}>
            <p>두리는 최근 방문지 주변을 걸어요. 실제 이동 경로는 수집하지 않아요.</p>
            <p>MapLibre&ensp;OpenFreeMap&ensp;© OpenMapTiles&ensp;© OpenStreetMap 기여자&ensp;ODbL</p>
        </Modal>}
        {Array.isArray(sheet) && <Modal title="같은 위치의 장소" close={close}>
            {pins.filter(p=>sheet.includes(p.id)).map(row)}
        </Modal>}
    </section>
}

export const MapView = (props:MapViewProps) => props.home
    ? <HomeMap key={String(props.places.some(p=>p.kind==='visited' && p.date))} {...props} places={visitsByDate(props.places)}/>
    : <Atlas {...props}/>
