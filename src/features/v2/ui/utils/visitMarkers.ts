import type { Camera, Located, Marker } from '../types/map.types'
import { COMPACT_ZOOM } from '../const/visitMarkers.const'
import { lngLat, project, regionOf } from './map.utils'

export function visitMarkers(pins:Located[], camera:Camera, width:number, height:number, wide:boolean):Marker[] {
    if (wide) return []
    // Build each province independently before testing for collisions across borders.
    const groups:Marker[] = []
    const byRegion = new Map<string,Marker[]>()
    for (const place of pins) {
        const {x,y} = project(lngLat(place),camera,width,height)
        if (x<0 || x>width || y<0 || y>height) continue
        const region = regionOf(place)
        const local = byRegion.get(region) ?? []
        const near = local.find(m=>Math.hypot(m.x-x,m.y-y)<48)
        if (near) near.places.push(place)
        else {
            const marker = {x,y,places:[place]}
            groups.push(marker)
            local.push(marker)
            byRegion.set(region,local)
        }
    }
    // Merge only entire groups when there is no room for both touch targets.
    const result:Marker[] = []
    for (const group of groups) {
        const overlap = result.find(m=>{
            const compact = camera.zoom<COMPACT_ZOOM && group.places.length>1 && m.places.length>1
            return Math.hypot(group.x-m.x,group.y-m.y)<(compact?33:46)
        })
        if (overlap) overlap.places.push(...group.places)
        else result.push(group)
    }
    return result
}

export const groupName = (marker:Marker) => [...new Set(marker.places.map(regionOf).filter(Boolean))].join(' ')
