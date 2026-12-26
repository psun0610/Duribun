import type { Map as LibreMap } from 'maplibre-gl'

import { MOTION_QUERY, REGION_VIEWS } from '../const/map.const'
import type { Camera, Located, Point } from '../types/map.types'
import { frame, lngLat, project } from './map.utils'

export type Viewport = { camera: Camera; width:number; height:number }

export const nationwide = (width:number,height:number) =>
    frame({mode:'map',region:'',pins:[]},width,height)

export const countryVisible = ({camera,width,height}:Viewport,previous:boolean) => {
    const tolerance=previous?30:5
    const landmarks:Point[]=[[126.5,33.4],[126.57,37.55],[128.3,38.35],[129.22,35.08]]
    return camera.zoom<6.98 && landmarks.every(point=>{
        const {x,y}=project(point,camera,width,height)
        return x>=-tolerance && x<=width+tolerance && y>=-tolerance && y<=height+tolerance
    })
}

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
