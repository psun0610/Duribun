import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { Map as LibreMap } from 'maplibre-gl'

import { useTheme } from '@/components/ThemeProvider'
import { areaAt, regionAt, loadAreas, paintAreas, type Areas } from '../utils/areaLayers'
import { countryVisible, expandGroup, regionCamera, reveal } from '../utils/atlasCamera'
import type { Located } from '../types/map.types'

export const useAtlas = (map:LibreMap|null,counts?:Record<string,number>) => {
    const {theme}=useTheme()
    const [areas,setAreas]=useState<Areas>()
    const [unavailable,setUnavailable]=useState(false)
    const [position,setPosition]=useState({country:true,region:''})
    const [attempt,setAttempt]=useState(0)
    const region=position.region
    const enabled=!!counts
    useEffect(()=>{
        if (!enabled) return
        let cancelled=false
        loadAreas().then(data=>{
            if (!cancelled) setAreas(data)
        },()=>{if (!cancelled) setUnavailable(true)})
        return ()=>{cancelled=true}
    },[enabled,attempt])
    useEffect(()=>{
        if (map && areas && counts) paintAreas(map,areas,counts,region,theme)
    },[map,areas,counts,region,theme])

    const settle=useEffectEvent((instance:LibreMap,manual?:string)=>{
        const {clientWidth:width,clientHeight:height}=instance.getContainer()
        if (!width || !height) return
        const country=countryVisible(instance.getZoom(),position.country)
        // An interrupted flight can emit moveend with its original destination.
        const destination=manual && regionCamera(manual,width,height)
        const arrived=destination && Math.abs(instance.getZoom()-destination.zoom)<.01 &&
            instance.project(destination.center).dist(instance.project(instance.getCenter()))<1
        const next=country?'':arrived && manual?manual:(areas?areaAt(instance,areas,region):region)
        if (country!==position.country || next!==region) setPosition({country,region:next})
    })
    const deferred=useRef<string|undefined>(undefined)
    const choose=(next:string)=>{
        if (!map || (!areas && !unavailable && next)) {
            deferred.current=next
            return
        }
        reveal(map,regionCamera(next,map.getContainer().clientWidth,map.getContainer().clientHeight),next)
    }
    useEffect(()=>{
        if (!map) return
        const moved=(event:{atlasRegion?:string;type:string})=>settle(map,event.atlasRegion)
        const click=(event:import('maplibre-gl').MapMouseEvent)=>{
            const target=event.originalEvent.target
            if (target instanceof Element && target.closest('button[data-lng]')) return
            if (!areas || map.getZoom()>=11.65) return
            // Hit-test the original rings, independent of tile simplification and layer order.
            const name=regionAt(areas,event.lngLat.toArray())
            if (name) reveal(map,regionCamera(name,map.getContainer().clientWidth,map.getContainer().clientHeight),name)
        }
        map.on('moveend',moved)
        map.on('click',click)
        if (deferred.current!==undefined && (areas || unavailable)) {
            const next=deferred.current
            deferred.current=undefined
            reveal(map,regionCamera(next,map.getContainer().clientWidth,map.getContainer().clientHeight),next)
        } else settle(map)
        return ()=>{
            map.off('moveend',moved)
            map.off('click',click)
        }
    },[map,areas,unavailable])

    return {areas,position,choose,unavailable,retryAreas:()=>{setUnavailable(false);setAttempt(n=>n+1)},
        expand:(places:Located[])=>!!map && expandGroup(map,places)}
}
