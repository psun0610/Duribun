import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Map as LibreMap, MapMouseEvent } from 'maplibre-gl'

import { useTheme } from '@/components/ThemeProvider'
import { AREA_FILL_LIMIT, REGION_NAMES } from '../const/map.const'
import { DETAIL_ZOOM } from '../const/visitMarkers.const'
import { areaAt, regionAt, loadAreas, paintAreas, type Areas } from '../utils/areaLayers'
import { atCamera, countryVisible, expandGroup, regionCamera, reveal } from '../utils/atlasCamera'
import type { Located } from '../types/map.types'

export const useAtlas = (map:LibreMap|null,counts?:Record<string,number>) => {
    const {theme}=useTheme()
    const [areas,setAreas]=useState<Areas>()
    const [unavailable,setUnavailable]=useState(false)
    const [position,setPosition]=useState({country:true,region:''})
    const [attempt,setAttempt]=useState(0)
    const region=position.region
    const enabled=!!counts
    // Location batches can replace the records without changing any province totals.
    const totals=counts && REGION_NAMES.map(name=>counts[name]).join('/')
    const paint=useEffectEvent(()=>{
        if (map && areas && counts) paintAreas(map,areas,counts,region,theme)
    })
    useEffect(()=>{ paint() },[map,areas,totals,region,theme])

    const settle=useEffectEvent((instance:LibreMap,manual?:string,data=areas)=>{
        const {clientWidth:width,clientHeight:height}=instance.getContainer()
        if (!width || !height) return
        const country=countryVisible(instance.getZoom(),position.country)
        // An interrupted flight can emit moveend with its original destination.
        const destination=manual && regionCamera(manual,width,height)
        const arrived=destination && atCamera(instance,destination)
        const next=country?'':arrived && manual?manual:(data?areaAt(instance,data,region):region)
        if (country!==position.country || next!==region) setPosition({country,region:next})
    })
    useEffect(()=>{
        if (!enabled || !map || areas || unavailable) return
        let cancelled=false
        let requested=false
        let cancelIdle:(()=>void)|undefined
        const load=()=>{
            if (cancelled || requested || !map.getContainer().clientWidth) return
            requested=true
            loadAreas().then(data=>{
                if (cancelled) return
                if (!map.isMoving()) settle(map,undefined,data)
                setAreas(data)
            },()=>{if (!cancelled) setUnavailable(true)})
        }
        // At neighbourhood scale, let the base map become interactive before
        // fetching and indexing province outlines. Zooming out promotes them.
        const zoom=()=>{if (map.getZoom()<AREA_FILL_LIMIT) load()}
        const idle=()=>{
            if (requested || cancelIdle) return
            const run=()=>{
                cancelIdle=undefined
                if (!map.isMoving()) load()
            }
            if (window.requestIdleCallback) {
                const id=window.requestIdleCallback(run,{timeout:700})
                cancelIdle=()=>window.cancelIdleCallback(id)
            } else {
                const id=window.setTimeout(run,50)
                cancelIdle=()=>window.clearTimeout(id)
            }
        }
        if (attempt || map.getZoom()<AREA_FILL_LIMIT) load()
        else if (map.loaded()) idle()
        map.on('zoom',zoom)
        map.on('idle',idle)
        return ()=>{
            cancelled=true
            cancelIdle?.()
            map.off('zoom',zoom)
            map.off('idle',idle)
        }
    },[enabled,map,areas,unavailable,attempt])
    const deferred=useRef<string|undefined>(undefined)
    const choose=(next:string)=>{
        if (!map) {
            deferred.current=next
            return
        }
        reveal(map,regionCamera(next,map.getContainer().clientWidth,map.getContainer().clientHeight),next)
    }
    const handleClick=useEffectEvent((instance:LibreMap,event:MapMouseEvent)=>{
        const target=event.originalEvent.target
        if (target instanceof Element && target.closest('button')) return
        if (!areas || instance.getZoom()>=DETAIL_ZOOM) return
        // Hit-test the original rings, independent of tile simplification and layer order.
        const name=regionAt(areas,event.lngLat.toArray())
        const {clientWidth,clientHeight}=instance.getContainer()
        if (name) reveal(instance,regionCamera(name,clientWidth,clientHeight),name)
    })
    useEffect(()=>{
        if (!map) return
        const moved=(event:{atlasRegion?:string;type:string})=>settle(map,event.atlasRegion)
        const click=(event:MapMouseEvent)=>handleClick(map,event)
        map.on('moveend',moved)
        map.on('click',click)
        let frame=0
        if (deferred.current!==undefined) {
            const next=deferred.current
            deferred.current=undefined
            reveal(map,regionCamera(next,map.getContainer().clientWidth,map.getContainer().clientHeight),next)
        } else frame=requestAnimationFrame(()=>{ if (!map.isMoving()) settle(map) })
        return ()=>{
            cancelAnimationFrame(frame)
            map.off('moveend',moved)
            map.off('click',click)
        }
    },[map])

    return {areas,position,choose,unavailable,retryAreas:()=>{setUnavailable(false);setAttempt(n=>n+1)},
        expand:(places:Located[])=>!!map && expandGroup(map,places)}
}
