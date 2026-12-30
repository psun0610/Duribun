import type { Camera, Label, Located, Marker, Point } from '../types/map.types'
import { AREA_LABELS, LABEL_OFFSETS } from '../const/visitMarkers.const'
import { ATLAS_MIN_ZOOM, NATIONAL_CENTER } from '../const/map.const'
import { inverse, lngLat, mercator, project, regionOf } from './map.utils'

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
    return groups
}

export const groupName = (marker:Marker) => regionOf(marker.places[0])

// Never pool visits across a boundary. Move only the count badge when two
// different provinces have targets closer than the diameter of the badge.
export function arrangeMarkers(markers:Marker[],compact:boolean,width:number,height:number) {
    const size=44
    const used = markers.filter(m=>m.places.length===1).map(m=>({x:m.x,y:m.y-24,r:24}))
    return markers.map(marker=>{
        const {x,y}=marker
        if (marker.places.length===1) return {...marker,dx:0,dy:0}
        const r=size/2
        const offsets=[[0,0]]
        for (const delta of [8,18,28,size+4]) {
            offsets.push([delta,0],[-delta,0],[0,-delta],[0,delta])
        }
        const [dx,dy]=offsets.find(([a,b])=>x+a>=r && y+b>=r && x+a<=width-r && y+b<=height-r-16 &&
            used.every(p=>Math.hypot(p.x-x-a,p.y-y-b)>=p.r+r)) ?? [0,0]
        used.push({x:x+dx,y:y+dy,r})
        return {...marker,dx,dy}
    })
}

// Keep all 17 city targets distinct on short phone screens. Offsets only affect
// the label, never the underlying region or its click destination.
export function regionLabels(camera:Camera,width:number,height:number) {
    const ratio=Math.min(1,Math.max(0,(6-camera.zoom)/(6-ATLAS_MIN_ZOOM)))
    const compact=camera.zoom<ATLAS_MIN_ZOOM
    return Object.entries(AREA_LABELS).flatMap(([text,point])=>{
        const {x,y} = project(point,camera,width,height)
        if (x<0 || x>width || y<0 || y>height) return []
        const [dx,dy]=LABEL_OFFSETS[text] ?? [0,0]
        // Taper the mainland labels only down to the smallest non-overlapping layout.
        // Jeju keeps its own geographic position below the mainland on short maps.
        if (compact && text!=='제주') {
            const base=project(point,{center:NATIONAL_CENTER,zoom:ATLAS_MIN_ZOOM},width,height)
            const actual=project(point,{center:NATIONAL_CENTER,zoom:camera.zoom},width,height)
            return [{text,point,x,y,dx:dx+base.x-actual.x,dy:dy+base.y-actual.y}]
        }
        return [{text,point,x,y,dx:dx*ratio,dy:dy*ratio}]
    })
}

const metro = new Set(['인천','대전','광주','대구','울산','부산'])
const priority = (name:string) => name==='서울' ? 0 : metro.has(name) ? 1 : 2

// Resolve overlapping hit boxes without moving the map's geographic anchors.
export function fitRegionTargets(anchors:ReturnType<typeof regionLabels>,width:number,height:number,
    target:number,credits:number,home=false) {
    const gap=target+1
    const half=target/2
    const placed:(typeof anchors[number] & {names:string[]})[]=[]
    const pending:string[]=[]
    const shifts=[0,-1,1,-2,2,-3,3,-4,4].flatMap(i=>
        [0,-1,1,-2,2,-3,3,-4,4].map(j=>({a:i*gap/5,b:j*gap/5})))
        .sort((a,b)=>a.a**2+a.b**2-b.a**2-b.b**2)
    for (const anchor of anchors) {
        const cx=anchor.x+anchor.dx,cy=anchor.y+anchor.dy
        const offset=shifts.find(({a,b})=>{
            const x=cx+a,y=cy+b
            return x>=half && x<=width-half && y>=(home && x>=112+half?0:56)+half && y<=height-credits-half &&
                (home || x<width-58-half || Math.abs(y-height/2)>48+half) &&
                placed.every(p=>Math.abs(p.x+p.dx-x)>=target+.5 || Math.abs(p.y+p.dy-y)>=target+.5)
        })
        if (offset) placed.push({...anchor,dx:anchor.dx+offset.a,dy:anchor.dy+offset.b,names:[anchor.text]})
        else if (placed.length) {
            const distance=(p:typeof placed[number])=>Math.hypot(p.x+p.dx-cx,p.y+p.dy-cy)
            placed.reduce((a,b)=>distance(a)<distance(b)?a:b).names.push(anchor.text)
        } else pending.push(anchor.text)
    }
    if (pending.length && placed.length) placed[0].names.push(...pending)
    for (const {names} of placed) names.sort((a,b)=>priority(a)-priority(b))
    return placed
}

export function districtLabels(markers:ReturnType<typeof arrangeMarkers>,compact:boolean,width:number,height:number) {
    const used = new Set<string>()
    const labels:(Label & {dx:number;dy:number})[] = []
    for (const marker of markers) {
        const {x,y,places,dx} = marker
        const text = groupName(marker)
        if (!text || used.has(text) || x<18 || x>width-18) continue
        const below = places.length===1 ? 35 : 46
        const above = places.length===1 ? -72 : -below
        const dy = [below,above].map(v=>v+marker.dy).find(offset=>{
            const top = y+offset
            return top>22 && top<height-42 &&
                !markers.some(m=>m!==marker && Math.abs(m.x+m.dx-x-dx)<52 && Math.abs(m.y+m.dy-(m.places.length===1?24:0)-top)<46) &&
                !labels.some(l=>Math.abs(l.x+l.dx-x-dx)<56 && Math.abs(l.y+l.dy-top)<44)
        })
        if (dy!==undefined) {
            labels.push({text,point:lngLat(places[0]),x,y,dx,dy})
            used.add(text)
        }
    }
    return labels
}

// Sample the visible area, not the centroid of a province that may be far away.
// Only label both sides if there is room to fit the text inside each boundary.
export function borderLabels(camera:Camera,width:number,height:number,pins:Marker[],regionAt:(p:Point)=>string) {
    const [cx,cy] = mercator(camera.center)
    const scale = 512 * 2**camera.zoom
    const at = (x:number,y:number) => inverse([cx+(x-width/2)/scale,cy+(y-height/2)/scale])
    const labels:Label[] = []
    for (const [u,v] of [[.29,.34],[.71,.64],[.3,.65],[.7,.34],[.48,.22],[.5,.8],[.18,.49],[.77,.5],
        [.16,.2],[.84,.2],[.16,.78],[.84,.78]]) {
        const x=width*u,y=height*v
        if (pins.some(p=>Math.abs(p.x-x)<52 && Math.abs(p.y-(p.places.length===1?24:0)-y)<42)) continue
        const point=at(x,y)
        const text=regionAt(point)
        if (!text || labels.some(l=>l.text===text || Math.abs(l.x-x)<68 && Math.abs(l.y-y)<48)) continue
        if ([[25,0],[-25,0],[0,19],[0,-19]].every(([dx,dy])=>regionAt(at(x+dx,y+dy))===text)) {
            labels.push({x,y,text,point})
        }
    }
    return labels.length>1 ? labels : []
}
