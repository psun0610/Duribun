import type { Map as LibreMap } from 'maplibre-gl'

import { MOTION_QUERY, REGION_VIEWS } from '../const/map.const'
import type { Camera, Located, Point } from '../types/map.types'
import { frame, lngLat, project } from './map.utils'

export type Viewport = { camera: Camera; width:number; height:number }

export const nationwide = (width:number,height:number) =>
    frame({mode:'map',region:'',pins:[]},width,height)

// Panning can move an island offscreen without changing the intended scale.
// Use different thresholds so a small pinch reversal keeps the current view.
export const countryVisible = (zoom:number,wasCountry:boolean) => zoom < (wasCountry?6.98:6.5)

export const atCamera = (map:LibreMap,camera:Camera) =>
    Math.abs(map.getZoom()-camera.zoom)<.01 &&
    map.project(camera.center).dist(map.project(map.getCenter()))<1

export const inView = (place:Located,{camera,width,height}:Viewport) => {
    const {x,y}=project(lngLat(place),camera,width,height)
    return x>=0 && x<=width && y>=0 && y<=height
}

export const regionCamera = (region:string,w:number,h:number):Camera => {
    if (!REGION_VIEWS[region]) return nationwide(w,h)
    const [lon,lat,zoom]=REGION_VIEWS[region]
    return {center:[lon,lat],zoom:Math.max(7.05,zoom+Math.log2(Math.min(w/358,h/398)))}
}

export const reveal = (map:LibreMap,target:Camera,region?:string) => {
    map.stop()
    const distance=map.project(target.center).dist(map.project(map.getCenter()))/Math.max(1,map.getContainer().clientWidth)
    const steps=Math.abs(target.zoom-map.getZoom())
    const meta={atlasRegion:region}
    if (matchMedia(MOTION_QUERY).matches || (distance<.002 && steps<.01)) {
        map.jumpTo(target,meta)
        return
    }
    const duration=Math.min(1080,770+steps*42+Math.log2(1+distance)*40)
    if (distance>1.2 && steps<3.2) map.flyTo({...target,duration,curve:1.35},meta)
    else map.easeTo({...target,duration},meta)
}

export const expandGroup = (map:LibreMap,places:Located[]) => {
    const xs=places.map(p=>p.longitude),ys=places.map(p=>p.latitude)
    const fit=map.cameraForBounds([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],
        {padding:{top:76,right:62,bottom:68,left:48},maxZoom:16.5})
    if (!fit?.center || fit.zoom==null || fit.zoom<=map.getZoom()+.1) return false
    const c=fit.center
    const center:Point=Array.isArray(c)?c:['lng' in c?c.lng:c.lon,c.lat]
    reveal(map,{center,zoom:fit.zoom})
    return true
}
