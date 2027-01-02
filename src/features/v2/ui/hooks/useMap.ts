import { motionTime } from '@/components/ui/motion'
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Map as LibreMap } from 'maplibre-gl'

import type { Camera, Label, MapScene, Point } from '../types/map.types'
import { ATLAS_MIN_ZOOM, HOME_MIN_ZOOM, INITIAL_FOCUS_GRACE_MS, MAP_BOUNDS, MOTION_QUERY, REGIONS } from '../const/map.const'
import { DETAIL_ZOOM } from '../const/visitMarkers.const'
import { frame, markers, project } from '../utils/map.utils'
import { atCamera } from '../utils/atlasCamera'
import { drawPattern, mapStyle } from '../utils/mapStyle.utils'
import { visitMarkers } from '../utils/visitMarkers'
import { useAtlas } from './useAtlas'
import { documentExit } from '../utils/documentExit'

type Anchor = {element: HTMLElement; point: Point}

// MapLibre emits render after drawing its canvas, before the browser paints that frame.
// A second animation frame or a React state update here makes overlays lag behind touch.
const positionAnchors = (map: LibreMap, anchors: Anchor[]) => {
    for (const {element,point} of anchors) {
        const {x,y}=map.project(point)
        const next=x+'px '+y+'px'
        if (element.style.translate!==next) element.style.translate=next
    }
}

// Label the current viewport from the loaded vector tiles using the app font.
// No glyph requests, private addresses or additional search API are involved.
const roadLabels = (map:LibreMap, width:number, height:number, previous:Label[]): Label[] => {
    if (!map.isStyleLoaded() || map.getZoom()<9) return []
    const result: Label[] = []
    // The same street may occur on several tile edges. Keep its visible anchor stable.
    const retained = new Map(previous.map(label=>[label.text,label.point]))
    for (const layer of ['place','transportation_name','poi']) {
        if (layer==='poi' && map.getZoom()<15) continue
        for (const f of map.querySourceFeatures('land',{sourceLayer:layer})) {
            const text=f.properties['name:ko'] || f.properties.name
            if (typeof text!=='string' || !/[가-힣]/.test(text) || text.length>13) continue
            const geo=f.geometry
            const pt=geo.type==='Point'?geo.coordinates:geo.type==='LineString'?
                geo.coordinates[Math.floor(geo.coordinates.length/2)]:null
            if (!pt) continue
            const saved=retained.get(text)
            const before=saved && map.project(saved)
            const point:Point=saved && before && before.x>=28 && before.x<=width-39 &&
                before.y>=35 && before.y<=height-30 ? saved : [pt[0],pt[1]]
            const {x,y}=map.project(point)
            if (x<28 || y<35 || x>width-39 || y>height-30) continue
            if (result.some(p=>p.text===text || Math.abs(x-p.x)<86 && Math.abs(y-p.y)<44)) continue
            result.push({text,x,y,point})
            if (result.length>=20) return result
        }
    }
    return result
}

// ResizeObserver callbacks run during layout. Apply camera and canvas changes in the
// next paint cycle, especially when an iOS sheet changes height around the map.
const afterResize = (element:HTMLElement, layout:()=>void) => {
    let frameId=0
    const observer=new ResizeObserver(()=>{
        cancelAnimationFrame(frameId)
        frameId=requestAnimationFrame(layout)
    })
    observer.observe(element)
    return ()=>{
        cancelAnimationFrame(frameId)
        observer.disconnect()
    }
}

export const useMap = (scene:MapScene) => {
    const container = useRef<HTMLDivElement>(null)
    const active = useRef<LibreMap | null>(null)
    const releaseFocus = useRef<(() => void) | undefined>(undefined)
    const beforeFocus = useRef<Camera | null>(null)
    const homeAnchor = useRef<Camera | null>(null)
    const restorePending = useRef(false)
    const [viewport,setViewport] = useState<{camera:Camera; width:number; height:number}>()
    const [labels,setLabels] = useState<Label[]>([])
    const [progress,setProgress] = useState<'loading'|'ready'|'failed'>('loading')
    const [attempt,setAttempt] = useState(0)
    const [picked,setPicked]=useState(false)
    const isHome = scene.mode==='home'
    const isAtlas = isHome || scene.mode==='map'
    const [instance,setInstance]=useState<LibreMap|null>(null)
    // Keep pin demand mounted, but don't create a national map while the
    // initial home location is unresolved. Later lookups keep the user's map.
    const waitingForHome=isHome && !instance && !!scene.pendingFocus
    const atlas=useAtlas(instance,scene.counts)
    const pendingArea=useRef<string|undefined>(undefined)
    const anchors=useRef<Anchor[]>([])
    const lastLabels=useRef<Label[]>([])
    useLayoutEffect(()=>{
        lastLabels.current=labels
        const surface=container.current?.parentElement
        if (!surface) return
        anchors.current=Array.from(surface.querySelectorAll<HTMLElement>('[data-lng][data-lat]'),
            element=>({element,point:[Number(element.dataset.lng),Number(element.dataset.lat)]}))
        if (active.current) positionAnchors(active.current,anchors.current)
    })
    // WebKit can composite a partially drawn canvas when the loading cover is removed.
    // Redraw once after the cover leaves, without moving the camera or refetching tiles.
    useEffect(()=>{
        if (progress==='ready') active.current?.triggerRepaint()
    },[progress])
    const currentScene = useEffectEvent(() => scene)
    useEffect(()=>{
        if (!scene.pendingFocus) releaseFocus.current?.()
    },[scene.pendingFocus])
    // Only explicit navigation may change the atlas camera. Receiving a visit never moves it.
    const scope = [scene.reset,scene.region,isHome && scene.pendingFocus,scene.focus?.id,scene.focus?.latitude,scene.focus?.longitude,
        scene.mode==='preview'?scene.start?.longitude:null,scene.mode==='preview'?scene.start?.latitude:null,
        ...isAtlas?[]:scene.pins.map(p=>[p.id,p.latitude,p.longitude].join(','))].join('/')
    const recenter = () => {
        const element = container.current
        if (!element?.clientWidth) return
        const camera=frame(scene,element.clientWidth,element.clientHeight)
        if (isHome) homeAnchor.current=camera
        active.current?.easeTo({...camera,duration:matchMedia(MOTION_QUERY).matches?0:motionTime(getComputedStyle(element),'map')})
    }
    useEffect(() => {
        const element = container.current
        if (!element || waitingForHome) return
        let isClosed = false
        let map: LibreMap | undefined
        let isStarted = false
        let timeout: ReturnType<typeof setTimeout>
        let isFailed = false
        let lastGrouping = 0
        let holdingMarker = false
        let labelFrame = 0
        let labelKey = ''
        const listeners = new AbortController()
        const fail = () => {
            if (!isClosed) {
                isFailed = true
                setProgress('failed')
            }
        }
        const update = () => {
            if (!map || isClosed || !element.clientWidth || holdingMarker) return
            const {clientWidth:width,clientHeight:height}=element
            const center=map.getCenter().toArray(), zoom=map.getZoom()
            setViewport(previous=>previous && previous.width===width && previous.height===height &&
                previous.camera.zoom===zoom && previous.camera.center[0]===center[0] &&
                previous.camera.center[1]===center[1] ? previous : {width,height,camera:{center,zoom}})
        }
        const updateLabels = () => {
            labelFrame=0
            if (isClosed || !map || map.isMoving() || !element.clientWidth || !map.isStyleLoaded()) return
            const {clientWidth:width,clientHeight:height}=element
            const zoom=map.getZoom()
            if (zoom<(isAtlas?DETAIL_ZOOM:9)) {
                labelKey=''
                if (lastLabels.current.length) setLabels([])
                return
            }
            // Boundary styling and the WebKit repaint each produce another idle.
            // Query only when the displayed land tiles have a new camera or size.
            const key=[...map.getCenter().toArray(),zoom,width,height].join('/')
            if (labelKey===key) return
            labelKey=key
            setLabels(roadLabels(map,width,height,lastLabels.current))
        }
        const start = async () => {
            isStarted = true
            const exit = documentExit()
            if (exit && (!await exit || isClosed)) return
            timeout = setTimeout(fail,currentScene().mode==='pick'?30000:14000)
            try {
                const deadline=performance.now()+INITIAL_FOCUS_GRACE_MS
                const { Map: MapLibre } = await import('maplibre-gl')
                if (isClosed) return
                // Let a pending recent location arrive alongside MapLibre instead
                // of fetching national tiles immediately before the local tiles.
                if (!isHome && currentScene().pendingFocus && performance.now()<deadline) {
                    await new Promise<void>(resolve=>{
                        const release=()=>{
                            clearTimeout(timer)
                            releaseFocus.current=undefined
                            resolve()
                        }
                        const timer=setTimeout(release,deadline-performance.now())
                        releaseFocus.current=release
                    })
                }
                const leaving = documentExit()
                if (leaving && !await leaving) return
                if (isClosed) return
                if (!element.clientWidth || !element.clientHeight) {
                    clearTimeout(timeout)
                    isStarted=false
                    return
                }
                const initial=frame(currentScene(),element.clientWidth,element.clientHeight)
                map = new MapLibre({
                    container:element,style:mapStyle(window.location.origin),...initial,
                    dragRotate:false,touchPitch:false,pitchWithRotate:false,
                    attributionControl:false,renderWorldCopies:false,fadeDuration:0,maxTileCacheSize:36,
                    minZoom:isHome?HOME_MIN_ZOOM:ATLAS_MIN_ZOOM,maxZoom:18,maxBounds:MAP_BOUNDS,
                    locale:{'Map.Title':'두리번 지도'},
                })
                active.current = map
                map.touchZoomRotate.disableRotation()
                if(currentScene().mode==='pick'){
                    map.on('click',event=>{
                        if(!map || !map.isStyleLoaded() || isFailed) return
                        map.jumpTo({center:event.lngLat,zoom:Math.max(15,map.getZoom())})
                        setPicked(true)
                    })
                    map.on('dragend',()=>setPicked(true))
                    map.getCanvas().addEventListener('keydown',event=>{
                        if(event.key.startsWith('Arrow'))setPicked(true)
                    })
                }
                map.on('style.load',() => {
                    if (isAtlas && map) setInstance(map)
                    for (const name of ['park','water']) {
                        const canvas = document.createElement('canvas')
                        canvas.width=canvas.height=128
                        const ctx=canvas.getContext('2d')
                        if (ctx && !map?.hasImage(name)) map?.addImage(name,drawPattern(ctx,name),{pixelRatio:2})
                    }
                })
                {
                    const instance=map
                    // MapLibre also recognizes a quick pinch (<30px per finger) as a
                    // two-finger tap. Reset just the tap recognizer once the span changes.
                    const host=instance.getCanvasContainer()
                    const options={capture:true,passive:true,signal:listeners.signal}
                    let span:number|undefined
                    const measure=(event:TouchEvent)=>{
                        const [a,b]=Array.from(event.touches)
                        if (!a || !b) return
                        const distance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
                        if (event.type==='touchstart') span=distance
                        else if (span!==undefined && Math.abs(span-distance)>8 && instance.doubleClickZoom.isEnabled()) {
                            span=undefined
                            instance.doubleClickZoom.disable()
                            instance.doubleClickZoom.enable()
                        }
                    }
                    host.addEventListener('touchstart',measure,options)
                    host.addEventListener('touchmove',measure,options)
                    if (isAtlas) {
                        // Do not detach a finger's starting node when the zoom level changes.
                        // Positions still follow the camera in the render handler below.
                        const track=(event:TouchEvent)=>{
                            if (event.type!=='touchstart' && !holdingMarker) return
                            const previous=holdingMarker
                            holdingMarker=Array.from(event.touches).some(touch =>
                                touch.target instanceof Element && host.contains(touch.target) &&
                                !!touch.target.closest('button[data-lng],button[data-walker]'))
                            if (previous && !holdingMarker) update()
                        }
                        host.addEventListener('touchstart',track,options)
                        host.ownerDocument.addEventListener('touchend',track,options)
                        host.ownerDocument.addEventListener('touchcancel',track,options)
                    }
                    map.on('render',()=>positionAnchors(instance,anchors.current))
                    // Refresh visible groups periodically, never use these updates to animate.
                    map.on('move',()=>{
                        const now=performance.now()
                        if (now-lastGrouping<140) return
                        lastGrouping=now
                        update()
                    })
                }
                map.on('moveend',update)
                map.on('idle',()=>{
                    if (isClosed || !map) return
                    clearTimeout(timeout)
                    if (!isFailed) setProgress('ready')
                    update()
                    if (!labelFrame) labelFrame=requestAnimationFrame(updateLabels)
                })
                map.on('error',fail)
                map.on('webglcontextlost',fail)
                update()
            } catch { fail() }
        }
        const stopResize = afterResize(element,() => {
            const width = element.clientWidth, height = element.clientHeight
            if (!width || !height || isClosed) return
            const camera=frame(currentScene(),width,height)
            if (!isStarted) {
                setViewport({width,height,camera})
                void start()
            } else if (map) {
                map.resize()
                update()
            }
        })
        return () => {
            isClosed=true
            listeners.abort()
            stopResize()
            releaseFocus.current?.()
            cancelAnimationFrame(labelFrame)
            clearTimeout(timeout)
            active.current=null
            map?.remove()
        }
    },[attempt,isAtlas,isHome,waitingForHome])
    const chooseArea=useEffectEvent((region:string)=>atlas.choose(region))
    useEffect(() => {
        // Hidden tabs have no layout box. Reframe on first reveal without resetting ordinary tab changes.
        const element=container.current
        if (!element || waitingForHome) return
        const stopResize = afterResize(element,() => {
            const width = element.clientWidth, height = element.clientHeight
            if (!width || !height) return
            const scene=currentScene()
            const map=active.current
            // A refreshing location is not a request to show the national view.
            // Keep the last camera until the lookup resolves, including a final miss.
            if (scene.mode==='home' && scene.pendingFocus && map && homeAnchor.current) {
                stopResize()
                return
            }
            const camera=(restorePending.current && beforeFocus.current) || frame(scene,width,height)
            if (scene.mode==='home') {
                // A late record may replace the initial national view, never a user's own camera.
                if (map && homeAnchor.current && (map.isMoving() || !atCamera(map,homeAnchor.current))) {
                    stopResize()
                    return
                }
                homeAnchor.current=camera
            } else if (scene.focus && map && !beforeFocus.current) {
                beforeFocus.current={center:map.getCenter().toArray(),zoom:map.getZoom()}
            }
            restorePending.current=false
            if (!scene.focus) beforeFocus.current=null
            if (pendingArea.current!==undefined && !scene.focus) {
                chooseArea(pendingArea.current)
                pendingArea.current=undefined
            } else {
                map?.jumpTo(camera)
                setViewport({camera,width,height})
            }
            stopResize()
        })
        return stopResize
    },[scope,waitingForHome])

    const atlasPins=useMemo(()=>!viewport || !isAtlas?[]:
        visitMarkers(scene.pins,viewport.camera,viewport.width,viewport.height,atlas.position.country),
        [isAtlas,scene.pins,viewport,atlas.position.country])
    const pins=!viewport || isAtlas?atlasPins:markers(scene,viewport.camera,viewport.width,viewport.height)
    const target=scene.mode==='preview' && scene.start && viewport
        ? project([scene.start.longitude,scene.start.latitude],viewport.camera,viewport.width,viewport.height) : null
    const names=isAtlas && (!viewport || viewport.camera.zoom<DETAIL_ZOOM)?[]:viewport && viewport.camera.zoom<9 ? Object.entries(REGIONS).map(([text,point])=>{
        const pixel=project(point,viewport.camera,viewport.width,viewport.height)
        return {text,point,...pixel}
    }) : viewport ? labels.map(l=>({...l,...project(l.point,viewport.camera,viewport.width,viewport.height)})) : []
    return {
        container,viewport,pins,progress,picked,picker:active,markerHost:instance?.getCanvasContainer(),walkMap:isAtlas?instance:null,
        ...atlas,
        afterFocus:(region:string)=>{pendingArea.current=region},
        names:names.filter((l,i)=>
            !(target && viewport && (
                (Math.abs(l.x-target.x)<48 && Math.abs(l.y-target.y+17)<30) ||
                (l.x<78 && l.y<60) || (l.x>viewport.width-74 && Math.abs(l.y-viewport.height/2+8)<36)
            )) &&
            !pins.some(p=>Math.abs(l.x-p.x)<54 && Math.abs(l.y-p.y+16)<39) &&
            !names.slice(0,i).some(p=>Math.abs(l.x-p.x)<46 && Math.abs(l.y-p.y)<24)),
        recenter,
        restore:()=>{restorePending.current=true},
        retry:()=>{setPicked(false);setInstance(null);setProgress('loading');setAttempt(n=>n+1)},
    }
}
