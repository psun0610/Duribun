'use client'

import { Button } from '@/components/ui/Button'
import { useId, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Heart, Info, LocateFixed, Map as AtlasIcon, MapPin, Sparkle } from 'lucide-react'
import 'maplibre-gl/dist/maplibre-gl.css'

import type { Place } from '../types'
import { PlacePhoto } from './PlaceCard'
import { PLACE_LOADING, PlaceSkeleton } from './Skeleton'
import { GrowthGauge } from './GrowthGauge'
import { PetArt } from './pet/PetArt'
import { PetReaction } from './pet/PetReaction'
import { MemoryHint } from './pairMemory/MemoryHint'
import { Companion } from './Companion'
import { GrowthSnack } from './GrowthSnack'
import { MapFailure, MapSurface } from './MapSurface'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { FootprintSort } from './FootprintSort'
import { VirtualList } from './VirtualList'
import type { MapViewProps, PlaceCardProps } from './types/ui.types'
import type { Marker } from './types/map.types'
import { REGION_NAMES } from './const/map.const'
import { DETAIL_ZOOM } from './const/visitMarkers.const'
import { labelPending, placeName, visitDate } from './utils/places.utils'
import { sortVisits, type Order } from './utils/footprintSort'
import { dayInKorea, reviewStatus } from './utils/journal.utils'
import { district, isLocated, regionOf } from './utils/map.utils'
import { useVisitMap } from './hooks/useVisitMap'
import { AREA_STEPS } from './utils/areaLayers'
import { THEMES } from '@/lib/themes'
import { useTheme } from '@/components/ThemeProvider'
import { inView } from './utils/atlasCamera'
import { useWalk } from './hooks/useWalk'
import s from './MapView.module.scss'
import orderUI from './FootprintSort.module.scss'

export { Duri } from './Duri'
export { PinPicker } from './PinPicker'

const PhotoPins = ({markers,session,current,select}: {
    markers:Marker[]; session:MapViewProps['session']; current?:string; select:(marker:Marker)=>void
}) => {
    return markers.filter(m=>m.places.length===1).map(marker=>{
        const place=marker.places[0]
        return <Button variant="neutral" key={place.id} type="button" className={s.pin} data-region={false}
            data-selected={current===place.id} onClick={()=>select(marker)}
            data-lng={place.longitude} data-lat={place.latitude}
            style={{translate:marker.x+'px '+marker.y+'px'}}
            aria-label={placeName(place)+' 상세 보기'}>
            <PlacePhoto session={session} place={place}/>
        </Button>
    })
}

const Stop = ({session,place,onOpen,compact}:PlaceCardProps & Pick<MapViewProps,'onOpen'> & {compact?:boolean}) => {
    const loading=labelPending(place)
    return <Button variant="neutral" type="button" className={s.stop} onClick={()=>onOpen(place.id)}
        aria-busy={loading || undefined} aria-label={loading ? PLACE_LOADING : undefined}>
        {!compact && <span className={s.thumb}><PlacePhoto session={session} place={place}/></span>}
        <span><strong>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</strong><small>
            {loading ? <PlaceSkeleton field="date"/> : place.kind==='candidate'?'데이트 픽':visitDate(place.date,dayInKorea())}
        </small></span>
        <ChevronRight size={15}/>
    </Button>
}

const HomeMap = (props:MapViewProps) => {
    const {session,onOpen,onPin,onGrowth,walking,snackFrom,onFed}=props
    const pet=session.state.pair?.pet
    const other=session.state.growth?.partner
    const name=session.state.growth?.pet?.name ?? (pet?.accepted?pet.name:'두리')
    const {map,counts,target:latest,focus,pins,group,selectGroup,closeGroup}=useVisitMap(props)
    const {country,region}=map.position
    const label=props.recentRecord?'최근 기록':'최근 방문'
    const [chosen,setChosen]=useState<string>()
    const stops=map.pins.filter(marker=>marker.places.length===1)
    const hasWalk=walking && !session.state.growth?.asleep && !!map.markerHost && stops.length>0
    const showStamp=hasWalk && !map.pins.some(m=>m.x<86 && m.y>(map.viewport?.height ?? 0)-86)
    const gestureHelp=useId()
    const {mascot,companion,note,call,petting,partnerPetting}=useWalk(stops,map.walkMap,hasWalk,!!snackFrom,!!other)
    const speaker=other?.pet.name===name?'내 두리 '+name:name
    const partnerName=other?.pet.name===name?'상대 두리 '+name:other?.pet.name
    const current=pins.find(p=>p.id===chosen) ?? latest
    const openStop=(id:string)=>{
        closeGroup()
        const stop=stops.find(m=>m.places[0].id===id)
        if (stop && hasWalk) call(stop,id)
        setChosen(id)
        onOpen(id)
    }
    return <section className={s.home} aria-label={latest?label:'방문 지도'}>
        <div className={s.cover}>
            <MapSurface map={map} home={latest?label:'방문'}
                onTap={hasWalk && (map.viewport?.camera.zoom ?? 0)>=DETAIL_ZOOM?call:undefined}
                atlas={{wide:country,counts,onRegion:map.choose,onGroup:selectGroup}}
                placePins={<>
                    <PhotoPins markers={map.pins} session={session} current={current?.id} select={m=>openStop(m.places[0].id)}/>
                    {hasWalk && <Button variant="neutral" type="button" ref={mascot} className={s.walker} data-walker="self"
                        data-speaker={other?speaker:undefined}
                        data-eating={snackFrom?true:undefined} aria-disabled={!!snackFrom}
                        aria-label={(other?speaker:'두리')+' 쓰다듬기'} aria-keyshortcuts="ArrowLeft ArrowRight"
                        aria-describedby={gestureHelp}>
                        <Companion state={session.state} snackFrom={snackFrom} petting={petting} walker/>
                        <span className={s.sparks} aria-hidden="true">
                            <Heart size={16}/><Sparkle size={13}/><Heart size={11}/>
                        </span>
                    </Button>}
                    {hasWalk && other && <Button variant="neutral" type="button" ref={companion} className={s.walker}
                        data-walker="partner" data-speaker={partnerName} aria-disabled={!!snackFrom}
                        aria-label={partnerName+' 쓰다듬기'} aria-keyshortcuts="ArrowLeft ArrowRight"
                        aria-describedby={gestureHelp}>
                        {partnerPetting && !snackFrom
                            ? <PetReaction {...partnerPetting} species={other.pet.species} count={other.xp}
                                item={other.item} pose={other.pose} reaction={other.reaction}/>
                            : <PetArt species={other.pet.species} item={other.item} count={other.xp} pose={other.pose} walker/>}
                        <span className={s.sparks} aria-hidden="true">
                            <Heart size={16}/><Sparkle size={13}/><Heart size={11}/>
                        </span>
                    </Button>}
                </>}>
                {showStamp && <svg className={s.stamp} viewBox="0 0 105 111" aria-hidden="true">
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
                {hasWalk && <>
                    <span id={gestureHelp} hidden>누르면 인사하고, 문지르거나 좌우 방향키를 누르면 두리가 좋아해요.</span>
                    <span ref={note} role="status" aria-atomic="true" className={s.note}/>
                </>}
                {snackFrom && !hasWalk && <span className={s.snackGuest} aria-hidden>
                    <Companion state={session.state} snackFrom={snackFrom}/>
                </span>}
                {focus && <Button variant="neutral" type="button" className={s.region} onClick={()=>{setChosen(undefined);map.recenter()}}
                    aria-label={label+'으로 돌아가기'}><LocateFixed size={16}/>{label}</Button>}
                <Button variant="neutral" type="button" className={s.nation} onClick={()=>map.choose('')}>
                    <AtlasIcon size={16}/>전국 지도</Button>
                {latest && latest.live!=='loading' && !focus && current===latest && <Button variant="neutral" type="button" className={s.missing} onClick={()=>latest.live?onOpen(latest.id):onPin(latest.id)}>
                    <MapPin size={16}/>위치 미확인&ensp;{latest.live?'상세 보기':'위치 지정'}
                </Button>}
            </MapSurface>
        </div>
        {current && <MemoryHint key={current.id} session={session} places={props.places} active={!!chosen && !snackFrom} target={current.id} show={onOpen}/>}
        <div className={s.meta}>
            {current && <Stop compact place={current} session={session} onOpen={onOpen}/>}
            <div className={s.mapActions}>
                <Button variant="neutral" type="button" className={s.growth} data-room-trigger
                    onClick={event=>{event.currentTarget.focus({preventScroll:true});onGrowth()}}
                    aria-label={name+' 돌보기'}>
                    <span className={s.petName}>{name}</span>
                    <ChevronRight size={12} className={s.enterRoom} aria-hidden="true"/>
                    {session.state.growth && <GrowthGauge compact xp={session.state.growth.xp}/>}
                </Button>
                <GrowthSnack session={session} onFed={onFed}/>
                <span className={s.snackStatus} role="status">{snackFrom?'간식 주기 완료':''}</span>
            </div>
        </div>
        <MapFailure map={map}/>
        {group && <BottomSheet title="모여 있는 장소" close={closeGroup}>
            <VirtualList items={pins.filter(p=>group.includes(p.id))} estimate={115}>
                {place=><PlaceRow key={place.id} place={place} session={session} onOpen={openStop} onPin={onPin}/>}
            </VirtualList>
        </BottomSheet>}
    </section>
}

const PlaceRow = ({place,session,onOpen,onPin}:PlaceCardProps & Pick<MapViewProps,'onOpen'|'onPin'>) => {
    const loading=labelPending(place)
    const both=place.myRated && place.partnerRated
    const rating=both?place.average:place.myRated?place.myRating:null
    const {self,partner}=session.state
    return <article className={s.row}>
        <Button variant="neutral" type="button" onClick={()=>onOpen(place.id)} aria-busy={loading || undefined}
            aria-label={loading ? PLACE_LOADING : undefined}>
            <span className={s.thumb}><PlacePhoto session={session} place={place}/></span>
            <span>
                <strong><span className={s.placeName}>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</span>
                    {rating!=null && <b>{!both && '내 별점 '}<Heart size={15} aria-hidden/>{rating.toFixed(1)}</b>}
                </strong>
                <small>{loading ? <PlaceSkeleton field="meta"/> :
                    <>{[regionOf(place),district(place)].filter(Boolean).join(' ') || place.address}
                        &ensp;{visitDate(place.date,dayInKorea())}</>}</small>
                {place.myRated && (place.preview || place.myReview?.comment) && <span className={s.snippet}><b>{self?.displayName ?? '나'}</b> {place.preview || place.myReview?.comment}</span>}
                {both && (place.partnerPreview || place.partnerReview?.comment) && <span className={s.snippet}><b>{partner?.displayName ?? '상대'}</b> {place.partnerPreview || place.partnerReview?.comment}</span>}
                {!both && <small>{reviewStatus(place)}</small>}
            </span>
            <ChevronRight size={14}/>
        </Button>
        {place.live!=='loading' && !isLocated(place) && <Button variant="neutral" type="button" onClick={()=>place.live?onOpen(place.id):onPin(place.id)}>
            <MapPin size={15}/>위치 미확인&ensp;{place.live?'상세 보기':'위치 지정'}
        </Button>}
    </article>
}

const Atlas = (props:MapViewProps) => {
    const {theme}=useTheme()
    const {session,onMap,onOpen,onPin,focusId}=props
    const [sheet,setSheet]=useState<'help'|'regions'|'districts'>()
    const {visits,counts,target,focus,pins,map,group,selectGroup,closeGroup,more,showMore,resolving}=useVisitMap(props)
    const regions=REGION_NAMES.slice().sort((a,b)=>counts[b]-counts[a] || a.localeCompare(b,'ko'))
    const visited=regions.filter(name=>counts[name])
    const {country,region}=map.position
    const failed=map.progress==='failed'
    const [byArea,setByArea]=useState(false)
    const [order,setOrder]=useState<Order>('최신순')
    const grouped=country && byArea && visited.length>0 && !failed
    const heading=failed?'전체 기록':country?'전국 발자국':'화면 안의 장소'
    const showLegend=!target && !map.unavailable && (map.viewport?.camera.zoom ?? 0)<11.65
    // Reuse the list order while panning. Pins and the camera keep their original input.
    const sorted=useMemo(()=>sortVisits(visits,order),[visits,order])
    const viewport=map.viewport
    const visible=useMemo(()=>failed || country ? sorted :
        sorted.filter(p=>isLocated(p) && viewport && inView(p,viewport)),[failed,country,sorted,viewport])
    const missing=useMemo(()=>!failed && (!country || grouped) ? sorted.filter(p=>
        p.live!=='loading' && !isLocated(p) && (country || !region || regionOf(p)===region)) : [],
        [country,failed,grouped,region,sorted])
    const loadingLocations = resolving || visits.some(labelPending)
    const regional=region?sorted.filter(p=>regionOf(p)===region):[]
    const towns=[...new Set(regional.map(district).filter(Boolean))]
    const close=()=>{setSheet(undefined);closeGroup()}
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
    const row=(place:Place)=><PlaceRow key={place.id} place={place} session={session}
        onOpen={id=>{close();onOpen(id)}} onPin={onPin}/>
    const areaRow=(name:string)=><Button variant="neutral" type="button" key={name} className={s.areaRow}
        aria-label={name+' '+counts[name]+'곳 보기'} onClick={()=>choose(name)}>
        <strong>{name}</strong><span>{counts[name]}곳</span><ChevronRight size={16}/>
    </Button>
    return <section className={s.atlas}>
        <div>
            <div className={s.frame}>
                <MapSurface map={map} atlas={{wide:country,counts,onRegion:choose,onGroup:selectGroup}}
                    placePins={<PhotoPins markers={map.pins} session={session} current={focus?.id}
                        select={m=>onOpen(m.places[0].id)}/>}>
                    <div className={s.tools}>
                        {target && <Button variant="neutral" type="button" aria-label="이전 지도" onClick={()=>{map.restore();onMap()}}><ChevronLeft size={18}/></Button>}
                        {!country && !target && <Button variant="neutral" type="button" aria-label="전국으로 돌아가기" onClick={()=>choose('')}>
                            <ChevronLeft size={18}/>
                        </Button>}
                        <Button variant="neutral" type="button" className={s.chooseArea} aria-label={'지역 선택, '+(country?'전국':region || '현재 지도')}
                            aria-haspopup="dialog" onClick={()=>setSheet('regions')}>
                            <AtlasIcon size={16}/>{country?'전국':region || '현재 지도'}<ChevronDown size={14}/>
                        </Button>
                    </div>
                    {showLegend ?
                        <Button variant="neutral" type="button" className={s.legend} aria-label="지도 안내" aria-haspopup="dialog" onClick={()=>setSheet('help')}>
                            <span>적음</span>
                            {THEMES[theme].steps.map((color,i)=><i key={AREA_STEPS[i]} style={{backgroundColor:color}}/>)}
                            <span>많음</span><Info size={13} aria-hidden/>
                        </Button> :
                        <Button variant="neutral" type="button" className={s.help} aria-label="지도 안내" aria-haspopup="dialog" onClick={()=>setSheet('help')}>
                            <Info size={17} aria-hidden/>
                        </Button>}
                    {target && <div className={s.focus}><Stop place={target} session={session} onOpen={onOpen}/></div>}
                </MapSurface>
            </div>
            <MapFailure map={map}/>
            {target && <MemoryHint key={target.id} session={session} places={visits} active={!sheet && !group} target={target.id} show={onOpen}/>}
        </div>
        <div className={s.places} data-footprints="map">
            <div className={orderUI.heading}>
                <h2>{heading} <small aria-live="polite">{visible.length}</small></h2>
                {country && !failed && visited.length>0 && <Button variant="neutral" type="button" className={orderUI.segment}
                    onClick={()=>setByArea(!byArea)}>
                    <span>{grouped?'장소별 보기':visited.length+'개 지역 보기'}</span>
                </Button>}
                {grouped?<small>방문 많은 순</small>:<FootprintSort scope={heading} order={order} setOrder={setOrder}/>}
            </div>
            {grouped ? visited.map(areaRow) : <VirtualList items={visible} estimate={115}>{row}</VirtualList>}
            {loadingLocations ? <p role="status">위치를 확인하고 있어요.</p>
                : !visits.length?<p>아직 다녀온 곳이 없어요.</p>:!failed && !country && !visible.length && <p>화면 안에 기록이 없어요.</p>}
            {more>0 && <div className={s.filters}>
                <Button variant="neutral" disabled={resolving} onClick={showMore}>지도에 {more}곳 더 표시</Button>
            </div>}
            {!failed && !country && towns.length>0 && <div className={s.filters}>
                <Button variant="neutral" type="button" onClick={()=>setSheet('districts')}>{region} 동네별 보기<ChevronDown size={15}/></Button>
            </div>}
            {grouped && <VirtualList items={sorted.filter(p=>isLocated(p)&&!regionOf(p))} estimate={115}>{row}</VirtualList>}
            {missing.length>0 && <details className={s.missingList}>
                <summary>위치 미확인 {missing.length}곳</summary>
                <VirtualList items={missing} estimate={155}>{row}</VirtualList>
            </details>}
        </div>
        {sheet==='regions' && <BottomSheet title="지역 선택" close={close}>
            <div className={s.regions}>
                {['',...regions].map(name=><Button variant="neutral" type="button" key={name} aria-pressed={name?name===region:country}
                    onClick={()=>choose(name)}>{name || '전국'}<small>{name?counts[name]:visits.length}곳</small></Button>)}
            </div>
        </BottomSheet>}
        {sheet==='districts' && <BottomSheet title={region+' 동네별 보기'} close={close}>
            {towns.map(town=><details key={town} className={s.missingList}>
                <summary>{town}</summary>
                <VirtualList items={regional.filter(p=>district(p)===town)} estimate={115}>{row}</VirtualList>
            </details>)}
        </BottomSheet>}
        {sheet==='help' && <BottomSheet title="둘의 지도" close={close}>
            <p>방문한 장소 수에 따라 지역 색이 진해져요. 위치를 모르는 기록도 지역이 있으면 포함해요.</p>
            <p>두리는 최근 방문지 주변을 걸어요. 실제 이동 경로는 수집하지 않아요.</p>
            <p>MapLibre&ensp;OpenFreeMap&ensp;© OpenMapTiles&ensp;© OpenStreetMap 기여자&ensp;ODbL</p>
            <a href="/maps/ux17/credits.txt" target="_blank" rel="noreferrer">지역 경계 출처와 가공 정보</a>
        </BottomSheet>}
        {group && <BottomSheet title="모여 있는 장소" close={close}>
            <VirtualList items={pins.filter(p=>group.includes(p.id))} estimate={115}>{row}</VirtualList>
        </BottomSheet>}
    </section>
}

export const MapView = (props:MapViewProps) => props.home ? <HomeMap {...props}/> : <Atlas {...props}/>
