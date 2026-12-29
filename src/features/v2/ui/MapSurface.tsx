import { Button } from '@/components/ui/Button'
import { createPortal } from 'react-dom'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Info, LocateFixed, Minus, Plus } from 'lucide-react'

import type { MapSurfaceProps } from './types/map.types'
import { Skeleton } from './Skeleton'
import { BottomSheet } from '@/components/ui/BottomSheet'
import credit from './HomeCredits.module.scss'
import { VisitMarkers } from './VisitMarkers'
import s from './MapView.module.scss'

export const MapCredits = ({live=false,sourceUrl,boundaries}:{live?:boolean;sourceUrl?:string|null;boundaries?:boolean}) => <aside className={s.credits} aria-label="지도 출처">
    {(live || sourceUrl) && <><a href={sourceUrl || 'https://map.kakao.com'} target="_blank" rel="noreferrer">위치 카카오맵</a>&ensp;</>}
    {boundaries && <><a href="/maps/ux17/credits.txt" target="_blank" rel="noreferrer">SGIS / vuski 가공</a>&ensp;</>}
    <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>
    &ensp;
    <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">© OpenMapTiles</a>
    &ensp;
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
</aside>

function HomeCredits({live,ready,boundaries}:{live:boolean;ready:boolean;boundaries:boolean}) {
    const label=useRef<HTMLElement>(null)
    const [show,setShow]=useState(false)
    const [compact,collapse]=useState(false)
    useEffect(()=>{
        const node=label.current
        if(!ready || compact || !node || !window.IntersectionObserver)return
        let timer:number | undefined
        let visible=false
        const update=()=>{
            window.clearTimeout(timer)
            if(visible && !document.hidden)timer=window.setTimeout(()=>collapse(true),5100)
        }
        const observe=new IntersectionObserver(([entry])=>{
            visible=entry.intersectionRatio>=0.9
            update()
        },{threshold:0.9})
        observe.observe(node)
        document.addEventListener('visibilitychange',update)
        return ()=>{
            window.clearTimeout(timer)
            observe.disconnect()
            document.removeEventListener('visibilitychange',update)
        }
    },[ready,compact])
    const providers=<><a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>
        <a href="https://openmaptiles.org" target="_blank" rel="noreferrer">© OpenMapTiles</a></>
    const osm=<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    return <>
        <aside ref={label} className={s.credits+' '+credit.source} aria-label="지도 출처" data-compact={compact}>
            {providers}
            <span>{osm}</span>
            <Button variant="neutral" type="button" aria-haspopup="dialog" aria-label="지도 출처 자세히 보기" onClick={()=>setShow(true)}>
                <Info size={16} aria-hidden/>
            </Button>
        </aside>
        {show && <BottomSheet title="지도 출처" close={()=>setShow(false)}>
            <div className={credit.links}>
                {live && <a href="https://map.kakao.com" target="_blank" rel="noreferrer">장소 위치 카카오맵</a>}
                {boundaries && <a href="/maps/ux17/credits.txt" target="_blank" rel="noreferrer">행정 경계 SGIS / vuski 가공</a>}
                {providers}
                {osm}
            </div>
        </BottomSheet>}
    </>
}

export const MapSurface = ({map,home,preview,children,onTap,atlas,placePins}:MapSurfaceProps) => {
    const {container,names,pins,zoom,recenter,progress} = map
    const tap=useEffectEvent((x:number,y:number)=>onTap?.({x,y}))
    const interactive=!!onTap
    const live=preview?.live ?? pins.some(marker=>marker.places.some(place=>place.live==='found'))
    useEffect(()=>{
        const host=map.markerHost
        if (!host || !interactive) return
        let pending:number
        let start:PointerEvent|undefined
        const cancel=()=>{window.clearTimeout(pending);start=undefined}
        const down=(event:PointerEvent)=>{
            cancel()
            if (event.isPrimary && event.button===0 && event.target instanceof HTMLCanvasElement) start=event
        }
        const move=(event:PointerEvent)=>{
            if (start && Math.hypot(event.clientX-start.clientX,event.clientY-start.clientY)>4) cancel()
        }
        const click=(event:MouseEvent)=>{
            if (!start || event.detail!==1 || !(event.target instanceof HTMLCanvasElement)) return
            const {left,top}=host.getBoundingClientRect()
            cancel()
            pending=window.setTimeout(()=>tap(event.clientX-left,event.clientY-top),310)
        }
        host.addEventListener('pointerdown',down)
        host.addEventListener('pointermove',move)
        host.addEventListener('pointercancel',cancel)
        host.addEventListener('wheel',cancel)
        host.addEventListener('click',click)
        return ()=>{
            cancel()
            host.removeEventListener('pointerdown',down)
            host.removeEventListener('pointermove',move)
            host.removeEventListener('pointercancel',cancel)
            host.removeEventListener('wheel',cancel)
            host.removeEventListener('click',click)
        }
    },[map.markerHost,interactive])
    return <div className={s.surface} data-preview={preview?true:undefined}>
        <div ref={container} className={s.canvas} role={preview?'group':undefined}
            aria-label={preview?preview.address+' 위치 지도':home?home+' 지도':'확대할 수 있는 전국 지도'}/>
        {progress==='loading' && <Skeleton variant="map"/>}
        {/* MapLibre tracks only fingers whose start target is inside its canvas container. */}
        {atlas && map.markerHost && createPortal(<>
            <VisitMarkers map={map} atlas={atlas}/>
            {placePins}
        </>,map.markerHost)}
        {!home && !atlas && names.map(p=><span aria-hidden="true" key={p.text} className={s.street}
            data-lng={p.point[0]} data-lat={p.point[1]} style={{translate:p.x+'px '+p.y+'px'}}>{p.text}</span>)}
        {children}
        <div className={s.zoom}>
            <Button variant="neutral" type="button" aria-label="지도 확대" onClick={()=>zoom(1)}><Plus size={17}/></Button>
            <Button variant="neutral" type="button" aria-label="지도 축소" onClick={()=>zoom(-1)}><Minus size={17}/></Button>
            {!atlas && <Button variant="neutral" type="button" aria-label={preview?'장소로 돌아가기':'지도 위치 복귀'} onClick={recenter}><LocateFixed size={18}/></Button>}
        </div>
        {home && !preview ? <HomeCredits live={live} boundaries={!!atlas} ready={progress==='ready'}/> :
            <MapCredits boundaries={!!atlas} sourceUrl={preview?.sourceUrl} live={live}/>}
    </div>
}

export const MapFailure = ({map}:Pick<MapSurfaceProps,'map'>) => map.progress==='failed' ?
    <div role="alert" className={s.failure}>배경 지도를 불러오지 못했어요.
        <Button variant="neutral" type="button" onClick={map.retry}>다시 시도</Button>
    </div> : map.unavailable ? <div role="status" className={s.failure}>지역 경계를 불러오지 못했어요.
        <Button variant="neutral" type="button" onClick={map.retryAreas}>다시 시도</Button>
    </div> : null
