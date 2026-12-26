import type { Pin, Place } from '../../types'
import type { Camera, Located, MapScene, Marker, Pixel, Point } from '../types/map.types'
import { NATIONAL_CENTER, PROVINCES, REGIONS, REGION_NAMES } from '../const/map.const'

export const province = (address: string) => {
    const first = address.trim().replace(/^대한민국\s+/, '').split(/\s/)[0]
    const short = Object.hasOwn(PROVINCES, first) ? PROVINCES[first] : first.replace(/(특별자치시|광역시|특별시|시|도)$/, '')
    return REGION_NAMES.includes(short) ? short : ''
}
export const regionOf = (p: Place) => province(p.address) || province(p.region)

export const district = (p: Place) => {
    const parts = p.address.trim().replace(/^대한민국\s+/, '').split(/\s+/)
    if (province(parts[0])) parts.shift()
    const result = []
    for (const name of parts) {
        if (!/^[가-힣\d·.]+[시군구읍면동]$/.test(name)) break
        result.push(name)
        if (!name.endsWith('시')) break
    }
    return result.join(' ')
}

export const hasPin = (place: Partial<Pin> | Pick<Place, 'latitude' | 'longitude'>): place is Pin =>
    place.latitude != null && place.longitude != null &&
    place.latitude >= 32 && place.latitude <= 39 && place.longitude >= 124 && place.longitude <= 132.3
export const isLocated = (p: Place): p is Located => p.live !== 'missing' && hasPin(p)
export const lngLat = (p: Pin): Point => [p.longitude, p.latitude]

const distance = (a: Pin, b: Pin) => Math.hypot(
    (a.longitude - b.longitude) * Math.cos(a.latitude * Math.PI / 180), a.latitude - b.latitude
) * 111.2

export const visitsByDate = (places: Place[]) => places.filter(p => p.kind === 'visited')
    .sort((a,b) => (b.date ?? '').localeCompare(a.date ?? ''))

export const homeStops = (visits: Place[], today: string) => {
    const dated = visits.filter(p => p.date && p.date <= today &&
        /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) &&
        new Date(p.date).toISOString().startsWith(p.date))
    const latest = dated[0]
    // Do not fall back to another visit if the latest dated record has no position.
    if (!latest || !isLocated(latest)) return {latest, pins: []}
    const nearby = dated.slice(1).filter(isLocated).filter(p => distance(latest,p) < 1.5)
        .sort((a,b) => distance(latest,a) - distance(latest,b)).slice(0,2)
    return {latest, pins: [latest,...nearby]}
}

export const mercator = ([lon,lat]: Point): Point =>
    [(lon+180)/360, (1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2]
export const inverse = ([x,y]: Point): Point =>
    [x*360-180, Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI]

export const frame = ({mode, region, pins, focus, start}: MapScene, w: number, h: number): Camera => {
    const isHome = mode === 'home'
    // Show the neighbourhood when viewing a place. Keep precision for manual positioning.
    if (focus) return {center:lngLat(focus), zoom:14.5}
    if (start && hasPin(start)) return {center:lngLat(start), zoom:mode==='preview'?14:16}
    if (!region && !isHome || !pins.length) {
        if (REGIONS[region]) return {center: REGIONS[region], zoom: 11}
        return {center:NATIONAL_CENTER, zoom:Math.min(6.35,Math.log2(Math.max(130,h-73)/9.9))}
    }
    const points = pins.map(p => mercator(lngLat(p)))
    const x = points.map(p => p[0]), y = points.map(p => p[1])
    const dx = Math.max(...x)-Math.min(...x), dy = Math.max(...y)-Math.min(...y)
    const zoom = Math.min(16.35, Math.log2(Math.min(
        Math.max(70,w-(isHome?120:170))/(512*dx), Math.max(32,h-(isHome?195:197))/(512*dy)
    )))
    const scale = 512 * 2**zoom
    return {zoom, center:inverse([
        (Math.min(...x)+Math.max(...x))/2+(isHome?0:16)/scale,
        (Math.min(...y)+Math.max(...y))/2-(isHome?5:20)/scale,
    ])}
}

// The same Mercator projection keeps touch targets in place during lazy loading and without WebGL.
export const project = (pt: Point, camera: Camera, w: number, h: number): Pixel => {
    const [x,y] = mercator(pt), [cx,cy] = mercator(camera.center)
    const scale = 512 * 2**camera.zoom
    return {x:(x-cx)*scale+w/2, y:(y-cy)*scale+h/2}
}

export const markers = (scene: MapScene, camera: Camera, w: number, h: number) => {
    const isHome = scene.mode === 'home'
    const aggregate = !isHome && !scene.region && !scene.focus && camera.zoom < 8.8
    const result: Marker[] = []
    const seen = new Map<string, Marker>()
    for (const pin of scene.pins) {
        const region = aggregate ? regionOf(pin) : ''
        const {x,y} = project(lngLat(pin),camera,w,h)
        if (!isHome && !region && (x < -15 || y < -10 || x > w+15 || y > h+48)) continue
        const neighbor = region ? seen.get(region) : result.find(m => Math.hypot(m.x-x,m.y-y) < 49)
        if (neighbor && !isHome) {
            neighbor.places.push(pin)
        } else {
            const marker = {x,y,places:[pin],region}
            if (region) seen.set(region,marker)
            result.push(marker)
        }
    }
    // Keep every individual photo button reachable even if records share a building.
    if (isHome) {
        for (let i=1; i<result.length; i++) {
            const m = result[i]
            const first = m.x
            for (const delta of [0,50,-50,100,-100]) {
                const x = first+delta
                if (x>=25 && x<=w-25 && result.slice(0,i).every(v=>Math.hypot(v.x-x,v.y-m.y)>=48)) {
                    m.x=x
                    break
                }
            }
        }
    }
    return result
}

export const walkingStops = (points:Pixel[], height:number) => points.map(p=>{
    const below = Math.max(...points.filter(other=>Math.abs(other.x-p.x)<60).map(other=>other.y))
    return {x:p.x,y:Math.min(height-90,below+4)}
})

export const closest = (points: Pixel[], at: Pixel) =>
    points.reduce((best,p,i) => Math.hypot(p.x-at.x,p.y-at.y) <
        Math.hypot(points[best].x-at.x,points[best].y-at.y) ? i : best, 0)
