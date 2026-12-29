import type { Pin, Place } from '../../types'
import type { Camera, Located, MapScene, Marker, Pixel, Point } from '../types/map.types'
import { HOME_MIN_ZOOM, NATIONAL_CENTER, PROVINCES, REGIONS, REGION_NAMES } from '../const/map.const'

export const province = (address: string) => {
    const first = address.trim().replace(/^대한민국\s+/, '').split(/\s/)[0]
    const short = Object.hasOwn(PROVINCES, first) ? PROVINCES[first] : first.replace(/(특별자치시|광역시|특별시|시|도)$/, '')
    return REGION_NAMES.includes(short) ? short : ''
}
export const regionOf = (p: Place) => p.userRegionCode || province(p.address) || province(p.region)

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
export const isLocated = (p: Place): p is Located => p.live !== 'missing' && p.live !== 'loading' && hasPin(p)
export const lngLat = (p: Pin): Point => [p.longitude, p.latitude]

export const visitsByDate = (places: Place[]) => places.filter(p => p.kind === 'visited')
    .sort((a,b) => (b.date ?? '').localeCompare(a.date ?? ''))

const HOME_PINS = 3
const REGIONAL_PINS = 6

// Select a stable prefix before filtering out completed lookups. Taking the
// first six pending rows on each render would silently fetch a whole region.
export const mapLookups = (
    visits: Place[], target: Place | undefined, home: boolean, region: string,
    limit = REGIONAL_PINS
) => {
    const targetIds = target?.live === 'loading' ? [target.id] : []
    const area = region || (home && targetIds.length ? target?.userRegionCode : '')
    if (!area || (!home && target)) return { ids: targetIds, more: 0, next: 0 }
    const rows = visits.filter(p => p.userPlaceName && p.userRegionCode === area && p.live && p.id !== target?.id)
    const count = home ? HOME_PINS - (target ? 1 : 0) : limit
    const ids = rows.slice(0, count).filter(p => p.live === 'loading').map(p => p.id)
    let more = 0
    let next = count
    if (!home) for (let i = count; i < rows.length && more < REGIONAL_PINS; i++) {
        if (rows[i].live !== 'loading') continue
        more++
        next = i + 1
    }
    return { ids: [...targetIds, ...ids], more, next }
}

// Never borrow another record's coordinates if the latest dated visit lacks a position.
export const latestVisit = (visits: Place[], today: string) =>
    visits.find(p => p.date && p.date <= today &&
        /^\d{4}-\d{2}-\d{2}$/.test(p.date) && Number.isFinite(Date.parse(p.date)) &&
        new Date(p.date).toISOString().startsWith(p.date))

export const mercator = ([lon,lat]: Point): Point =>
    [(lon+180)/360, (1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2]
export const inverse = ([x,y]: Point): Point =>
    [x*360-180, Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI]

export const frame = ({mode, region, pins, focus, start}: MapScene, w: number, h: number): Camera => {
    // Show the neighbourhood when viewing a place. Keep precision for manual positioning.
    if (focus) return {center:lngLat(focus), zoom:14.5}
    if (start && hasPin(start)) return {center:lngLat(start), zoom:mode==='preview'?14:16}
    if (!region || !pins.length) {
        if (REGIONS[region]) return {center: REGIONS[region], zoom: 11}
        // On the compact home map keep Jeju above the attribution strip.
        const center:Point=h<320?[NATIONAL_CENTER[0],35.74]:NATIONAL_CENTER
        return {center,zoom:Math.min(6.35,Math.max(HOME_MIN_ZOOM,Math.log2(Math.max(130,h-73)/9.9)))}
    }
    const points = pins.map(p => mercator(lngLat(p)))
    const x = points.map(p => p[0]), y = points.map(p => p[1])
    const dx = Math.max(...x)-Math.min(...x), dy = Math.max(...y)-Math.min(...y)
    const zoom = Math.min(16.35, Math.log2(Math.min(
        Math.max(70,w-170)/(512*dx), Math.max(32,h-197)/(512*dy)
    )))
    const scale = 512 * 2**zoom
    return {zoom, center:inverse([
        (Math.min(...x)+Math.max(...x))/2+16/scale,
        (Math.min(...y)+Math.max(...y))/2-20/scale,
    ])}
}

// The same Mercator projection keeps touch targets in place during lazy loading and without WebGL.
export const project = (pt: Point, camera: Camera, w: number, h: number): Pixel => {
    const [x,y] = mercator(pt), [cx,cy] = mercator(camera.center)
    const scale = 512 * 2**camera.zoom
    return {x:(x-cx)*scale+w/2, y:(y-cy)*scale+h/2}
}

export const markers = (scene: MapScene, camera: Camera, w: number, h: number) => {
    const aggregate = !scene.region && !scene.focus && camera.zoom < 8.8
    const result: Marker[] = []
    const seen = new Map<string, Marker>()
    for (const pin of scene.pins) {
        const region = aggregate ? regionOf(pin) : ''
        const {x,y} = project(lngLat(pin),camera,w,h)
        if (!region && (x < -15 || y < -10 || x > w+15 || y > h+48)) continue
        const neighbor = region ? seen.get(region) : result.find(m => Math.hypot(m.x-x,m.y-y) < 49)
        if (neighbor) {
            neighbor.places.push(pin)
        } else {
            const marker = {x,y,places:[pin],region}
            if (region) seen.set(region,marker)
            result.push(marker)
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
