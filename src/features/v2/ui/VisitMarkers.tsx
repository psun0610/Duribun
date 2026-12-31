import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { useLayoutEffect, useMemo, useState } from 'react'

import type { MapSurfaceProps } from './types/map.types'
import { COMPACT_ZOOM, DETAIL_ZOOM } from './const/visitMarkers.const'
import { regionAt } from './utils/areaLayers'
import { arrangeMarkers, borderLabels, districtLabels, fitRegionTargets, groupName, regionLabels } from './utils/visitMarkers'
import { compareRegions } from './const/map.const'
import s from './VisitMarkers.module.scss'
import mapStyles from './MapView.module.scss'

export const VisitMarkers = ({map:{viewport,pins,names,areas,container},atlas,home}:Pick<MapSurfaceProps,'map'|'atlas'|'home'>) => {
    const [bounds,setBounds]=useState({target:44,credits:20})
    const [choices,setChoices]=useState<string[]>()
    const [sample,setSample]=useState<HTMLButtonElement|null>(null)
    useLayoutEffect(()=>{
        const source=container.current?.parentElement?.querySelector('aside')
        if (!source || !sample || !atlas?.wide) return
        const measure=()=>{
            // A pan can replace the first label before a queued resize callback runs.
            if (!sample.isConnected || !sample.getClientRects().length) return
            const font=parseFloat(getComputedStyle(sample).fontSize)
            if (!Number.isFinite(font)) return
            const target=Math.max(44,Math.ceil(font*2+8))
            const credits=Math.ceil(source.getBoundingClientRect().height)
            setBounds(prev=>prev.target===target && prev.credits===credits?prev:{target,credits})
        }
        const observer=new ResizeObserver(measure)
        observer.observe(source)
        observer.observe(sample)
        measure()
        return ()=>observer.disconnect()
    },[container,atlas?.wide,sample])
    const provinces = useMemo(()=>{
        if (!areas || !viewport || viewport.camera.zoom<DETAIL_ZOOM || atlas?.wide) return []
        return borderLabels(viewport.camera,viewport.width,viewport.height,pins,p=>regionAt(areas,p))
    },[areas,viewport,pins,atlas?.wide])
    if (!viewport || !atlas) return null
    const {camera,width,height} = viewport
    const {onRegion,onGroup,counts} = atlas
    if (atlas.wide) return <>
        {fitRegionTargets(regionLabels(camera,width,height),width,height,bounds.target,bounds.credits,!!home).map(({text,point,x,y,dx,dy,names},index)=>
        <Button ref={index===0?setSample:undefined} variant="neutral" key={text} type="button" className={s.region} data-atlas="region" data-visited={names.some(name=>counts[name])}
            data-lng={point[0]} data-lat={point[1]} data-dx={dx} data-dy={dy}
            style={{translate:x+'px '+y+'px',left:dx,top:dy}}
            aria-haspopup={names.length>1?'dialog':undefined}
            aria-label={names.length>1?names.join(', ')+' 지역 선택':text+' 지역 확대'}
            onClick={()=>names.length>1?setChoices([...names].sort(compareRegions)):onRegion(text)}>
            <span>{names[0]}</span></Button>)}
        {choices && <BottomSheet title="지역 선택" close={()=>setChoices(undefined)}>
            <div className={mapStyles.regions}>{choices.map(name=>
                <Button key={name} variant="neutral" onClick={()=>{setChoices(undefined);onRegion(name)}}>{name}</Button>)}</div>
        </BottomSheet>}
    </>

    const compact = camera.zoom<COMPACT_ZOOM
    const detailed = camera.zoom>=DETAIL_ZOOM
    const markers = arrangeMarkers(pins,compact,width,height)
    const districts = detailed ? [] : districtLabels(markers,compact,width,height)
    return <>
        {names.filter(n=>!provinces.some(p=>Math.abs(p.x-n.x)<34+n.text.length*6 && Math.abs(p.y-n.y)<28))
            .map(n=><span key={n.text} className={mapStyles.street} aria-hidden
                data-lng={n.point[0]} data-lat={n.point[1]} style={{translate:n.x+'px '+n.y+'px'}}>{n.text}</span>)}
        {provinces.map(({text,point,x,y})=>
            <Button variant="neutral" key={text} type="button" className={s.province} data-atlas="province"
                data-lng={point[0]} data-lat={point[1]} style={{translate:x+'px '+y+'px'}}
                aria-label={text+' 지역 확대'} onClick={()=>onRegion(text)}>{text}</Button>)}
        {districts.map(({text,point,x,y,dx,dy})=>
            <Button variant="neutral" key={text} type="button" className={s.district} data-atlas="district"
                data-lng={point[0]} data-lat={point[1]} data-dx={dx} data-dy={dy}
                style={{translate:x+'px '+y+'px',left:dx,top:dy}}
                aria-label={text+' 지역 확대'} onClick={()=>onRegion(text)}><span>{text}</span></Button>)}
        {markers.filter(m=>m.places.length>1).map(m=>
            <Button variant="neutral" key={m.places[0].id} type="button" className={s.group} data-atlas="group" data-compact={compact}
                data-lng={m.places[0].longitude} data-lat={m.places[0].latitude} data-dx={m.dx} data-dy={m.dy}
                style={{translate:m.x+'px '+m.y+'px',left:m.dx,top:m.dy}}
                aria-label={(groupName(m) || '모인 핀')+' '+m.places.length+'곳 확대'}
                onClick={()=>onGroup(m)}>{m.places.length}</Button>)}
    </>
}
