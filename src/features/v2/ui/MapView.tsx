'use client'

import { Diary } from './days/Diary'
import type { DiaryProps } from './days/types/day.types'
import { FootprintRow } from './FootprintRow'
import { Button } from '@/components/ui/Button'
import { useId, useMemo, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Heart, Info, LocateFixed, Map as AtlasIcon, Sparkle } from 'lucide-react'
import 'maplibre-gl/dist/maplibre-gl.css'

import type { Place } from '../types'
import { PlacePhoto } from './PlaceCard'
import { PetArt } from './pet/PetArt'
import { PetReaction } from './pet/PetReaction'
import { MemoryHint } from './pairMemory/MemoryHint'
import { Companion } from './Companion'
import { MapFailure, MapSurface } from './MapSurface'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { VirtualList } from './VirtualList'
import type { MapViewProps, PlaceCardProps } from './types/ui.types'
import type { Marker } from './types/map.types'
import { REGION_NAMES } from './const/map.const'
import { DETAIL_ZOOM } from './const/visitMarkers.const'
import { placeName, visitDate } from './utils/places.utils'
import { dayInKorea } from './utils/journal.utils'
import { district, isLocated, regionOf } from './utils/map.utils'
import { useVisitMap } from './hooks/useVisitMap'
import { AREA_STEPS } from './utils/areaLayers'
import { THEMES } from '@/lib/themes'
import { useTheme } from '@/components/ThemeProvider'
import { inView } from './utils/atlasCamera'
import { useWalk } from './hooks/useWalk'
import s from './MapView.module.scss'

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
    return <Button variant="neutral" type="button" className={s.stop} onClick={()=>onOpen(place.id)}>
        {!compact && <span className={s.thumb}><PlacePhoto session={session} place={place}/></span>}
        <span><strong>{placeName(place)}</strong><small>
            {place.kind==='candidate'?'데이트 픽':visitDate(place.date,dayInKorea())}
        </small></span>
        <ChevronRight size={15}/>
    </Button>
}

const HomeMap = (props:MapViewProps) => {
    const {session,onOpen,walking,snackFrom}=props
    const pet=session.state.pair?.pet
    const other=session.state.growth?.partner
    const name=session.state.growth?.pet?.name ?? (pet?.accepted?pet.name:'두리')
    const {map,counts,target:latest,focus,pins,group,selectGroup,closeGroup}=useVisitMap(props)
    const {country}=map.position
    const label=props.recentRecord?'최근 기록':props.homeArea?.center?'우리 동네':'최근 방문'
    const [chosen,setChosen]=useState<string>()
    const stops=map.pins.filter(marker=>marker.places.length===1)
    const hasWalk=walking && !session.state.growth?.asleep && !!map.markerHost && stops.length>0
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
    return <section className={s.home} aria-label={latest || props.homeArea?.ids.length ? label : '방문 지도'}>
        <div data-pull-ignore className={s.cover}>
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
                {hasWalk && <>
                    <span id={gestureHelp} hidden>누르면 인사하고, 문지르거나 좌우 방향키를 누르면 두리가 좋아해요.</span>
                    <span ref={note} role="status" aria-atomic="true" className={s.note}/>
                </>}
                {snackFrom && !hasWalk && <span className={s.snackGuest} aria-hidden>
                    <Companion state={session.state} snackFrom={snackFrom}/>
                </span>}
                {focus && <Button variant="neutral" type="button" className={s.region} onClick={()=>{setChosen(undefined);map.recenter()}}
                    aria-label={label+(props.homeArea?.center?'로':'으로')+' 돌아가기'}><LocateFixed size={16}/>{label}</Button>}
            </MapSurface>
        </div>
        {current && <MemoryHint key={current.id} session={session} places={props.places} active={!!chosen && !snackFrom} target={current.id} show={onOpen}/>}
        <span className={s.snackStatus} role="status">{snackFrom?'간식 주기 완료':''}</span>
        <MapFailure map={map}/>
        {group && <BottomSheet title="모여 있는 장소" close={closeGroup}>
            <VirtualList items={pins.filter(p=>group.includes(p.id))} estimate={115}>
                {place=><FootprintRow key={place.id} place={place} session={session} onOpen={openStop}/>}
            </VirtualList>
        </BottomSheet>}
    </section>
}

type Props=MapViewProps & {
    feed?: Omit<DiaryProps,'search'|'closeSearch'|'clearDate'>
}
const Atlas = (props:Props) => {
    const {theme}=useTheme()
    const {session,onMap,onOpen,focusId,feed}=props
    const [sheet,setSheet]=useState<'help'|'regions'|'districts'>()
    const {visits,counts,target,focus,pins,map,group,selectGroup,closeGroup,more,showMore,resolving}=useVisitMap(props)
    const regions=REGION_NAMES.slice().sort((a,b)=>counts[b]-counts[a] || a.localeCompare(b,'ko'))
    const {country,region}=map.position
    const failed=map.progress==='failed'
    const showLegend=!target && !map.unavailable && (map.viewport?.camera.zoom ?? 0)<11.65
    const viewport=map.viewport
    // Pin data is deduplicated and can include a focused candidate. Feed data never is.
    const all=feed?.data.places ?? visits
    const visible=useMemo(()=>failed || country || !viewport ? all : all.filter(p=>
        isLocated(p) ? inView(p,viewport) : !region || !regionOf(p) || regionOf(p)===region
    ),[failed,country,all,viewport,region])
    const regional=region?all.filter(p=>regionOf(p)===region):[]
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
    const row=(place:Place)=><FootprintRow key={place.id} place={place} session={session}
        onOpen={id=>{close();onOpen(id)}}/>
    return <section className={s.atlas}>
        <div>
            <div data-pull-ignore className={s.frame}>
                <MapSurface map={map} atlas={{wide:country,counts,onRegion:choose,onGroup:selectGroup}}
                    placePins={<PhotoPins markers={map.pins} session={session} current={focus?.id}
                        select={m=>onOpen(m.places[0].id)}/>}>
                    <div className={s.tools}>
                        {target && <Button variant="neutral" type="button" aria-label="이전 지도" onClick={()=>{map.restore();onMap()}}><ChevronLeft size={18}/></Button>}
                        {!country && !target && <Button variant="neutral" type="button" aria-label="전국으로 돌아가기" onClick={()=>choose('')}>
                            <ChevronLeft size={18}/>
                        </Button>}
                        <Button variant="neutral" type="button" className={s.chooseArea} aria-label={'지역 선택, '+(country?'전국':region || '현재 지도')}
                            aria-haspopup="dialog" disabled={props.loading} onClick={()=>setSheet('regions')}>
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
        <div className={s.places}>
            {feed && <Diary {...feed} scope={visible} search={false} clearDate={()=>{}} closeSearch={()=>{}}
                chooseArea={!failed && country ? choose : undefined}/>}
            {resolving && <p role="status">위치를 확인하고 있어요.</p>}
            {more>0 && <div className={s.filters}>
                <Button variant="neutral" disabled={resolving} onClick={showMore}>지도에 {more}곳 더 표시</Button>
            </div>}
            {!failed && !country && towns.length>0 && <div className={s.filters}>
                <Button variant="neutral" type="button" onClick={()=>setSheet('districts')}>{region} 동네별 보기<ChevronDown size={15}/></Button>
            </div>}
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
            <p>두리는 지도에 보이는 장소 주변을 걸어요. 실제 이동 경로는 수집하지 않아요.</p>
            <p>MapLibre&ensp;OpenFreeMap&ensp;© OpenMapTiles&ensp;© OpenStreetMap 기여자&ensp;ODbL</p>
            <a href="/maps/ux17/credits.txt" target="_blank" rel="noreferrer">지역 경계 출처와 가공 정보</a>
        </BottomSheet>}
        {group && <BottomSheet title="모여 있는 장소" close={close}>
            <VirtualList items={pins.filter(p=>group.includes(p.id))} estimate={115}>{row}</VirtualList>
        </BottomSheet>}
    </section>
}

export const MapView = (props:Props) => props.home ? <HomeMap {...props}/> : <Atlas {...props}/>
