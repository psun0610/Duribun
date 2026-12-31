import { useEffect, useMemo, useState } from 'react'

import type { MapViewProps } from '../types/ui.types'
import type { Marker } from '../types/map.types'
import { REGION_NAMES } from '../const/map.const'
import { isLocated, mapLookups, regionOf, visitsByDate } from '../utils/map.utils'
import { useMap } from './useMap'

export const useVisitMap = ({places,home,focusId,resetIndex,homeArea,recentRecord,active=true,session}:MapViewProps) => {
    const visits=useMemo(()=>visitsByDate(places),[places])
    const counts=useMemo(()=>{
        const totals=Object.fromEntries(REGION_NAMES.map(name=>[name,0]))
        for (const visit of visits) {
            const name=regionOf(visit)
            if (name) totals[name]++
        }
        return totals
    },[visits])
    const target=home ? recentRecord ?? homeArea?.target : places.find(p=>p.id===focusId)
    const focus=target && isLocated(target)?target:undefined
    const pins=useMemo(()=>{
        const located=visits.filter(isLocated).filter(p=>p.id!==focus?.id)
        if (focus) located.unshift(focus)
        return located
    },[visits,focus])
    const map=useMap({mode:home?'home':'map',region:'',pins,focus,counts,reset:resetIndex,
        homeCenter:homeArea?.center, pendingFocus:!!homeArea?.ids.length || target?.live==='loading'})
    const [expanded,setExpanded]=useState<{region:string;limit:number}>()
    const region=focusId || map.position.country || map.progress==='failed' ? '' : map.position.region
    const limit=expanded?.region===region ? expanded.limit : undefined
    const request=useMemo(()=>home ? {
        ids:recentRecord?.live==='loading' ? [recentRecord.id] : homeArea?.ids ?? [],
        more:0, next:0,
    } : mapLookups(visits,target,region,limit),[visits,target,home,region,limit,homeArea,recentRecord])
    const demand=session.api.demand
    useEffect(()=>active && request.ids.length ? demand?.pins(request.ids,home) : undefined,
        [active,demand,request,home])
    const more=demand ? request.more : 0
    const showMore=()=>setExpanded({region,limit:request.next})
    const [group,setGroup]=useState<string[]>()
    const selectGroup=(marker:Marker)=>{
        if (!map.expand(marker.places)) setGroup(marker.places.map(p=>p.id))
    }
    return {visits,counts,target,focus,pins,map,group,selectGroup,closeGroup:()=>setGroup(undefined),
        more,showMore,resolving:!!demand && request.ids.length>0}
}
