'use client'

import Image from 'next/image'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Heart, Info, Map as AtlasIcon, MapPin, Plus, Sparkle } from 'lucide-react'
import 'maplibre-gl/dist/maplibre-gl.css'

import { photoUrl, type Place } from '../types'
import { Art } from './Art'
import { GrowthGauge } from './GrowthGauge'
import { Companion } from './Companion'
import { GrowthSnack } from './GrowthSnack'
import { MapFailure, MapSurface } from './MapSurface'
import { Modal } from './Modal'
import type { MapViewProps, PlaceCardProps } from './types/ui.types'
import type { Marker } from './types/map.types'
import { REGION_NAMES } from './const/map.const'
import { dayInKorea, formatDay, reviewStatus } from './utils/journal.utils'
import { district, homeStops, isLocated, regionOf, visitsByDate } from './utils/map.utils'
import { useMap } from './hooks/useMap'
import { AREA_STEPS } from './utils/areaLayers'
import { THEMES } from '@/lib/themes'
import { useTheme } from '@/components/ThemeProvider'
import { inView } from './utils/atlasCamera'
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

const HomeMap = ({session,places,onOpen,onMap,onPin,onGrowth,walking,snackFrom,onFed}:MapViewProps) => {
    const {latest,pins}=homeStops(places,dayInKorea())
    const region=latest?regionOf(latest):''
    const map=useMap({mode:'home',pins,region})
    const [chosen,setChosen]=useState<{latest:string;id:string}>()
    const hasWalk=walking && pins.length>0
    const gestureHelp=useId()
    const {mascot,note,stop:walkStop,call,petting}=useWalk(map.pins,map.viewport?.height ?? 0,hasWalk,!!snackFrom,session.state.growth?.reaction)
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
                    <button type="button" ref={mascot} className={s.walker} data-eating={snackFrom?true:undefined} aria-disabled={!!snackFrom}
                        aria-label="두리 쓰다듬기" aria-keyshortcuts="ArrowLeft ArrowRight"
                        aria-describedby={gestureHelp}>
                        <Companion state={session.state} snackFrom={snackFrom} petting={petting} walker/>
                        <span className={s.sparks} aria-hidden="true">
                            <Heart size={16}/><Sparkle size={13}/><Heart size={11}/>
                        </span>
                    </button>
                    <span id={gestureHelp} hidden>누르면 인사하고, 문지르거나 좌우 방향키를 누르면 두리가 좋아해요.</span>
                    <span ref={note} role="status" aria-atomic="true" className={s.note}/>
                </>}
                {snackFrom && (!hasWalk || !map.pins.length) && <span className={s.snackGuest} aria-hidden>
                    <Companion state={session.state} snackFrom={snackFrom}/>
                </span>}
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
                <button type="button" className={s.growth} onClick={onGrowth} aria-label="성장 보기">
                    {session.state.growth ? <>성장<GrowthGauge compact xp={session.state.growth.xp}/></> : '성장 보기'}
                </button>
                <GrowthSnack session={session} onFed={onFed}/>
                <span className={s.snackStatus} role="status">{snackFrom?'간식 주기 완료':''}</span>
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
    const {theme}=useTheme()
    const {session,places,onMap,onOpen,onAdd,onPin,focusId}=props
    const [sheet,setSheet]=useState<'help'|'regions'|'districts'|string[]>()
    const visits=useMemo(()=>visitsByDate(places),[places])
    const counts=useMemo(()=>{
        const totals=Object.fromEntries(REGION_NAMES.map(name=>[name,0]))
        for (const visit of visits) {
            const name=regionOf(visit)
            if (name) totals[name]++
        }
        return totals
    },[visits])
    const regions=REGION_NAMES.slice().sort((a,b)=>counts[b]-counts[a] || a.localeCompare(b,'ko'))
    const visited=regions.filter(name=>counts[name])
    const target=places.find(p=>p.id===focusId)
    const focus=target && isLocated(target)?target:undefined
    const pins=visits.filter(isLocated).filter(p=>p.id!==focus?.id)
    if (focus) pins.unshift(focus)
    const map=useMap({mode:'map',region:'',pins,focus,counts,reset:props.resetIndex})
    const {country,region}=map.position
    const failed=map.progress==='failed'
    const visible=visits.filter(p=>isLocated(p) && map.viewport && inView(p,map.viewport))
    const inFrame=[...new Set(visible.map(regionOf))]
    const summary=inFrame.length===2 && !inFrame.includes('')
        ? inFrame.map(name=>name+' '+visible.filter(p=>regionOf(p)===name).length+'곳').join(' ')
        : visible.length+'곳'
    const missing=visits.filter(p=>!isLocated(p) && (country || !region || regionOf(p)===region))
    const regional=region?visits.filter(p=>regionOf(p)===region):[]
    const towns=[...new Set(regional.map(district).filter(Boolean))]
    const close=()=>setSheet(undefined)
    const filters=useRef<HTMLDivElement>(null)
    useEffect(()=>{
        const group=filters.current
        const button=group?.querySelector<HTMLElement>('[aria-pressed=true]')
        if (group) group.scrollLeft=button?button.offsetLeft-(group.clientWidth-button.offsetWidth)/2:0
    },[country,region])
    const choose=(name:string)=>{
        close()
        if (focusId) {
            map.afterFocus(name)
            onMap()
        } else map.choose(name)
        const frame=map.container.current
        const box=frame?.getBoundingClientRect()
        if (box && (box.top<0 || box.bottom>innerHeight)) frame?.scrollIntoView({block:'center'})
    }
    const select=(marker:Marker)=>{
        if (!map.expand(marker.places)) setSheet(marker.places.map(p=>p.id))
    }
    const row=(place:Place)=><PlaceRow key={place.id} place={place} session={session}
        onOpen={id=>{close();onOpen(id)}} onPin={onPin}/>
    const areaRow=(name:string)=><button type="button" key={name} className={s.areaRow}
        aria-label={name+' '+counts[name]+'곳 보기'} onClick={()=>choose(name)}>
        <strong>{name}</strong><span>{counts[name]}곳</span><ChevronRight size={16}/>
    </button>
    return <section className={s.atlas}>
        <div>
            <div className={s.frame}>
                <MapSurface map={map} atlas={{wide:country,counts,onRegion:choose,onGroup:select}}
                    placePins={map.pins.filter(marker=>marker.places.length===1).map(marker=>
                        <PhotoPin key={marker.places[0].id} marker={marker} session={session}
                            atlas current={focus?.id} select={()=>onOpen(marker.places[0].id)}/>)}>
                    <div className={s.tools}>
                        {target && <button type="button" aria-label="이전 지도" onClick={()=>{map.restore();onMap()}}><ChevronLeft size={18}/></button>}
                        <button type="button" aria-label="전국으로 돌아가기" onClick={()=>choose('')}>
                            <AtlasIcon size={16}/>{country?'전국':region || '현재 지도'}
                        </button>
                    </div>
                    {!target && !map.unavailable && (map.viewport?.camera.zoom ?? 0)<11.65 &&
                        <div className={s.legend} aria-label="방문 장소 수"><span>적음</span>
                            {THEMES[theme].steps.map((color,i)=><i key={AREA_STEPS[i]} style={{backgroundColor:color}}/>)}
                            <span>많음</span>
                        </div>}
                    {target && <div className={s.focus}><Stop place={target} session={session} onOpen={onOpen}/></div>}
                </MapSurface>
            </div>
            <MapFailure map={map}/>
            {map.unavailable && <div role="status" className={s.filters}>지역 경계를 불러오지 못했어요.
                <button type="button" onClick={map.retryAreas}>다시 시도</button></div>}
        </div>
        <div className={s.places}>
            <div className={s.heading}>
                <h2>{failed?'전체 기록':country?'전국 발자국':'화면 안의 장소'} <small aria-live="polite">
                    {failed?visits.length+'곳':country?visited.length+'개 지역 '+visits.length+'곳':summary}
                </small></h2>
                <button type="button" aria-label="지도 안내" onClick={()=>setSheet('help')}><Info size={17}/></button>
                <button type="button" onClick={onAdd}><Plus size={16}/>기록</button>
            </div>
            {!failed && <div className={s.filters}>
                <button type="button" aria-pressed={country} onClick={()=>choose('')}>전국</button>
                <div ref={filters} className={s.tabs} aria-label="지역 이동">
                    {regions.map(name=><button type="button" key={name}
                        aria-pressed={name===region} onClick={()=>choose(name)}>{name}</button>)}
                </div>
                <button type="button" onClick={()=>setSheet('regions')}>지역 선택<ChevronDown size={15}/></button>
            </div>}
            {failed?visits.map(row):country?visited.map(areaRow):visible.map(row)}
            {!visits.length?<p>아직 다녀온 곳이 없어요.</p>:!failed && !country && !visible.length && <p>화면 안에 기록이 없어요.</p>}
            {!failed && !country && towns.length>0 && <div className={s.filters}>
                <button type="button" onClick={()=>setSheet('districts')}>{region} 동네별 보기<ChevronDown size={15}/></button>
            </div>}
            {!failed && country && visits.filter(p=>isLocated(p)&&!regionOf(p)).map(row)}
            {!failed && missing.length>0 && <details className={s.missingList}>
                <summary>위치 미확인 {missing.length}곳</summary>{missing.map(row)}
            </details>}
        </div>
        {sheet==='regions' && <Modal title="지역 선택" close={close}>
            <div className={s.regions}>
                {['',...regions].map(name=><button type="button" key={name} aria-pressed={name?name===region:country}
                    onClick={()=>choose(name)}>{name || '전국'}<small>{name?counts[name]:visits.length}곳</small></button>)}
            </div>
        </Modal>}
        {sheet==='districts' && <Modal title={region+' 동네별 보기'} close={close}>
            {towns.map(town=><details key={town} className={s.missingList}>
                <summary>{town}</summary>{regional.filter(p=>district(p)===town).map(row)}
            </details>)}
        </Modal>}
        {sheet==='help' && <Modal title="둘의 지도" close={close}>
            <p>방문한 장소 수에 따라 지역 색이 진해져요. 위치를 모르는 기록도 지역이 있으면 포함해요.</p>
            <p>두리는 최근 방문지 주변을 걸어요. 실제 이동 경로는 수집하지 않아요.</p>
            <p>MapLibre&ensp;OpenFreeMap&ensp;© OpenMapTiles&ensp;© OpenStreetMap 기여자&ensp;ODbL</p>
            <a href="/maps/ux17/credits.txt" target="_blank" rel="noreferrer">지역 경계 출처와 가공 정보</a>
        </Modal>}
        {Array.isArray(sheet) && <Modal title="모여 있는 장소" close={close}>
            {pins.filter(p=>sheet.includes(p.id)).map(row)}
        </Modal>}
    </section>
}

export const MapView = (props:MapViewProps) => props.home
    ? <HomeMap key={String(props.places.some(p=>p.kind==='visited' && p.date))} {...props} places={visitsByDate(props.places)}/>
    : <Atlas {...props}/>
