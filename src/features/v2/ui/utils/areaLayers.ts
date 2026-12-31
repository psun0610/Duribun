import type { Map as LibreMap } from 'maplibre-gl'

import { THEMES, type Theme } from '@/lib/themes'
import { REGION_NAMES } from '../const/map.const'
import type { Point } from '../types/map.types'

type Geometry = {type:'Polygon';coordinates:Point[][]} | {type:'MultiPolygon';coordinates:Point[][][]}
type Shape = {type:'Feature';properties:{region:string};geometry:Geometry}
type Collection = {type:'FeatureCollection';features:Shape[]}
type Bounds = [number,number,number,number]
type Polygon = {rings:Point[][];box:Bounds}
export type Areas = {geo:Collection; index: Map<string,Polygon[]>}

export const AREA_STEPS = [1,3,5,8] as const

function envelope(points:Point[]):Bounds {
    const box:Bounds = [Infinity,Infinity,-Infinity,-Infinity]
    for (const [x,y] of points) {
        box[0]=Math.min(box[0],x)
        box[1]=Math.min(box[1],y)
        box[2]=Math.max(box[2],x)
        box[3]=Math.max(box[3],y)
    }
    return box
}

export function indexAreas(geo:Collection):Areas {
    const index = new Map<string,Polygon[]>()
    for (const {geometry,properties:{region}} of geo.features) {
        if (!REGION_NAMES.includes(region) || index.has(region)) throw Error('Invalid area')
        const parts = geometry.type==='Polygon' ? [geometry.coordinates] : geometry.coordinates
        index.set(region,parts.map(rings=>({rings,box:envelope(rings[0])})))
    }
    if (index.size!==REGION_NAMES.length) throw Error('Missing area')
    return {geo,index}
}

let request:Promise<Areas> | undefined
export async function loadAreas():Promise<Areas> {
    request ??= fetch('/maps/ux17/sido-20260201.json').then(async response=>{
        if (!response.ok) throw Error('Area boundaries unavailable')
        return indexAreas(await response.json())
    }).catch(error=>{
        request=undefined
        throw error
    })
    return request
}

export function regionBounds({index}:Areas,region:string):Bounds {
    const parts=index.get(region)
    if (!parts) throw Error('Unknown region')
    return envelope(parts.flatMap(({box:[w,s,e,n]}):Point[]=>[[w,s],[e,n]]))
}

function contains(ring:Point[],x:number,y:number) {
    let inside=false
    for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
        const [ax,ay]=ring[i], [bx,by]=ring[j]
        if ((ay>y)!==(by>y) && x < (bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside
    }
    return inside
}

// Test full-resolution geometry, independent of tile simplification and visibility.
export function regionAt({index}:Areas,[x,y]:Point):string {
    for (const [region,parts] of index) {
        for (const {rings,box:[w,s,e,n]} of parts) {
            if (x<w || x>e || y<s || y>n) continue
            if (contains(rings[0],x,y) && !rings.some((ring,i)=>i>0 && contains(ring,x,y))) return region
        }
    }
    return ''
}

// Intersect the actual rings, including holes and small islands. Province bounding
// boxes alone would include Gyeonggi even inside central Seoul.
function crossesView(ring:Point[],[west,south,east,north]:Bounds) {
    for (let i=1;i<ring.length;i++) {
        const [x,y]=ring[i-1], [u,v]=ring[i]
        if (Math.max(x,u)<west || Math.min(x,u)>east || Math.max(y,v)<south || Math.min(y,v)>north) continue
        if (x===u || y===v) return true
        const a=(west-x)/(u-x), b=(east-x)/(u-x)
        const c=(south-y)/(v-y), d=(north-y)/(v-y)
        if (Math.max(0,Math.min(a,b),Math.min(c,d))<=Math.min(1,Math.max(a,b),Math.max(c,d))) return true
    }
    return false
}

export function visibleRegions({index}:Areas,view:Bounds) {
    const [west,south,east,north]=view
    const visible=new Set<string>()
    for (const [region,parts] of index) {
        for (const {rings,box:[w,s,e,n]} of parts) {
            if (w>east || e<west || s>north || n<south) continue
            if (rings.some(ring=>crossesView(ring,view)) ||
                (contains(rings[0],west,south) && !rings.some((ring,i)=>i>0 && contains(ring,west,south)))) {
                visible.add(region)
                break
            }
        }
    }
    return visible
}

export function areaAt(map:LibreMap,areas:Areas,previous:string):string {
    const center=map.getCenter()
    const {x,y}=map.project(center)
    const exact=regionAt(areas,center.toArray())
    const nearby=(d:number)=>[[d,0],[-d,0],[0,d],[0,-d]].map(([dx,dy])=>
        regionAt(areas,map.unproject([x+dx,y+dy]).toArray()))
    if (exact) return previous && previous!==exact && nearby(9).includes(previous) ? previous : exact
    const coast=nearby(50).filter(Boolean)
    return coast.includes(previous) ? previous : coast[0] ?? ''
}

const source='duribun-areas'
const fill='area-visits'

// These cities share almost their entire perimeter with one province. Keep their
// own boundary neutral when highlighting the surrounding province.
const enclosed:Record<string,string>={경북:'대구',경기:'서울',전남:'광주'}

function addLayers(map:LibreMap,areas:Areas) {
    map.addSource(source,{type:'geojson',data:areas.geo,tolerance:.25,promoteId:'region'})
    map.addLayer({id:'area-base',type:'fill',source,paint:{
        'fill-color':'#fffdfc',
        'fill-opacity':['interpolate',['linear'],['zoom'],6.3,0,7.2,.30,8.5,.12,10,0],
    }})
    map.addLayer({id:fill,type:'fill',source,paint:{
        'fill-color':['to-color',['feature-state','shade'],'#fff0e6'],
        'fill-opacity':['interpolate',['linear'],['zoom'],6.25,.96,7,.60,8,.32,9,.16,10.5,.05,11.5,0],
    }})
    const opacity=(key:string,alpha:number):['case',['boolean',['feature-state',string],false],number,number]=>
        ['case',['boolean',['feature-state',key],false],alpha,0]
    map.addLayer({id:'area-muted',type:'fill',source,paint:{
        'fill-color':'#e0e6e5',
        'fill-opacity':['interpolate',['linear'],['zoom'],6.35,0,7.4,opacity('quiet',.55),
            9,opacity('quiet',.25),10.5,opacity('quiet',.08),11.5,0],
    }})
    const line={type:'line',source,layout:{'line-join':'round','line-cap':'round'}} as const
    map.addLayer({...line,id:'area-edge',paint:{
        'line-color':'#fffefa','line-width':['interpolate',['linear'],['zoom'],6,1.1,8,2.7,10,3.6],'line-opacity':.95,
    }})
    map.addLayer({...line,id:'area-rule',paint:{
        'line-color':'#617f79','line-width':['interpolate',['linear'],['zoom'],7,1,12,1.6],
        'line-opacity':['interpolate',['linear'],['zoom'],6.5,0,8,.5,12,.9],'line-dasharray':[3,2.6],
    }})
    map.addLayer({...line,id:'area-rim',paint:{
        'line-color':'#ffffff','line-width':['interpolate',['linear'],['zoom'],6.4,2,8,5.6,11,6.3,13,4.8],
        'line-opacity':opacity('selected',.98),
    }})
    map.addLayer({...line,id:'area-selected',paint:{
        'line-color':THEMES.pink.ink,'line-width':['interpolate',['linear'],['zoom'],6.4,1.3,8,2.6,10,3,13,2],
        'line-opacity':['interpolate',['linear'],['zoom'],6.25,0,7,opacity('selected',.98),11.65,opacity('selected',.98),12.75,0],
    }})
    map.addLayer({...line,id:'area-detail',paint:{
        'line-color':THEMES.pink.ink,'line-width':2.1,'line-dasharray':[3,2.5],
        'line-opacity':['interpolate',['linear'],['zoom'],11.65,0,12.7,opacity('selected',.95)],
    }})
    map.addLayer({...line,id:'area-inner-rim',paint:{
        'line-color':'#fffefa','line-width':5,
        'line-opacity':['interpolate',['linear'],['zoom'],11.65,opacity('inner',1),12.7,0],
    }})
    map.addLayer({...line,id:'area-inner-rule',paint:{
        'line-color':'#617f79','line-width':1.2,'line-dasharray':[3,2.6],
        'line-opacity':['interpolate',['linear'],['zoom'],11.65,opacity('inner',.7),12.7,0],
    }})
}

export function paintAreas(map:LibreMap,areas:Areas,counts:Record<string,number>,region:string,theme:Theme='pink'):void {
    if (!map.getSource(source)) addLayers(map,areas)
    const focused=areas.index.has(region)
    const {steps,ink}=THEMES[theme]
    for (const layer of ['area-selected','area-detail']) {
        if (map.getPaintProperty(layer,'line-color')!==ink) map.setPaintProperty(layer,'line-color',ink)
    }
    for (const id of REGION_NAMES) {
        const selected=id===region, quiet=focused && !selected
        let shade='#fff0e6'
        for (const [i,min] of AREA_STEPS.entries()) if (counts[id]>=min) shade=steps[i]
        const current=map.getFeatureState({source,id})
        const inner=enclosed[region]===id
        if (current.shade!==shade || current.selected!==selected || current.quiet!==quiet || current.inner!==inner) {
            map.setFeatureState({source,id},{selected,quiet,shade,inner})
        }
    }
}
