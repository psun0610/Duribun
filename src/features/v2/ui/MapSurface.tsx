import { createPortal } from 'react-dom'
import { LocateFixed, Minus, Plus } from 'lucide-react'

import type { MapSurfaceProps } from './types/map.types'
import { Skeleton } from './Skeleton'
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

export const MapSurface = ({map,home,preview,children,onTap,atlas,placePins}:MapSurfaceProps) => {
    const {container,names,pins,zoom,recenter,progress} = map
    return <div className={s.surface} data-preview={preview?true:undefined}>
        <div ref={container} className={s.canvas} role={preview?'group':undefined}
            aria-label={preview?preview.address+' 위치 지도':home?'최근 방문 지도':'확대할 수 있는 전국 지도'}
            onClick={onTap?event=>{
                const {left,top}=event.currentTarget.getBoundingClientRect()
                onTap({x:event.clientX-left,y:event.clientY-top})
            }:undefined}/>
        {progress==='loading' && <Skeleton variant="map"/>}
        {/* MapLibre tracks only fingers whose start target is inside its canvas container. */}
        {atlas && map.markerHost && createPortal(<>
            <VisitMarkers map={map} atlas={atlas}/>
            {placePins}
        </>,map.markerHost)}
        {!home && !atlas && names.map(p=><span aria-hidden="true" key={p.text} className={s.street}
            data-lng={p.point[0]} data-lat={p.point[1]} style={{translate:p.x+'px '+p.y+'px'}}>{p.text}</span>)}
        {children}
        {!home && <div className={s.zoom}>
            <button type="button" aria-label="지도 확대" onClick={()=>zoom(1)}><Plus size={17}/></button>
            <button type="button" aria-label="지도 축소" onClick={()=>zoom(-1)}><Minus size={17}/></button>
            {!atlas && <button type="button" aria-label={preview?'장소로 돌아가기':'지도 위치 복귀'} onClick={recenter}><LocateFixed size={18}/></button>}
        </div>}
        <MapCredits boundaries={!!atlas} sourceUrl={preview?.sourceUrl} live={preview?.live ?? pins.some(marker=>marker.places.some(place=>place.live==='found'))}/>
    </div>
}

export const MapFailure = ({map}:Pick<MapSurfaceProps,'map'>) => map.progress==='failed' ?
    <div role="alert" className={s.failure}>배경 지도를 불러오지 못했어요.
        <button type="button" onClick={map.retry}>다시 시도</button>
    </div> : null
