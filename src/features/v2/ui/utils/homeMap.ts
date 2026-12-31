import { HOME_LOOKUP_LIMIT } from '../../homeMapLimit'
import type { Place } from '../../types'
import { newest, venue } from '../reports/summary'
import type { HomeArea, Located, Point } from '../types/map.types'
import { datedVisits, isLocated, regionOf } from './map.utils'

const radius = 1000

// Clamp the day before subtracting calendar months (May 31 → February 28/29).
function since(today:string) {
    const start = new Date(today)
    const day = start.getUTCDate()
    start.setUTCMonth(start.getUTCMonth()-2,0)
    start.setUTCDate(Math.min(day,start.getUTCDate()))
    return start.toISOString().slice(0,10)
}

function distance(a:Located,b:Located) {
    const rad=Math.PI/180
    const x=(a.longitude-b.longitude)*Math.cos((a.latitude+b.latitude)*rad/2)
    return Math.hypot(x,a.latitude-b.latitude)*rad*6371000
}

function neighborhood(located:Located[], dates:Map<string,Set<string>>) {
    let best:Located[]=[]
    let score=0
    for (const pivot of located) {
        // Do not connect a chain of far-apart venues through adjacent pairs.
        const group=located.filter(p=>distance(pivot,p)<=radius)
        if (group.length<2) continue
        const days=new Set<string>()
        for (const p of group) dates.get(venue(p))?.forEach(day=>days.add(day))
        if (days.size>score || (days.size===score && located.indexOf(group[0])<located.indexOf(best[0]))) {
            score=days.size
            best=group
        }
    }
    if (!best.length) return {target:located[0]}
    const center:Point=[
        best.reduce((sum,p)=>sum+p.longitude,0)/best.length,
        best.reduce((sum,p)=>sum+p.latitude,0)/best.length,
    ]
    return {target:best[0],center}
}

export function homeArea(places:Place[], today:string):HomeArea {
    const start=since(today)
    const dated=datedVisits(newest(places),today)
    const recent=dated.filter(p=>p.date>=start)
    const rows=recent.length?recent:dated
    const days=new Map<string,Set<string>>()
    for (const p of rows) {
        const area=regionOf(p)
        if (!area) continue
        if (!days.has(area)) days.set(area,new Set())
        days.get(area)!.add(p.date)
    }
    // Rows are newest first, so a tie keeps the more recently visited province.
    let region=''
    for (const [area,set] of days) if (set.size>(days.get(region)?.size??0)) region=area

    const candidates:Place[]=[]
    const dates=new Map<string,Set<string>>()
    for (const p of rows) {
        if (regionOf(p)!==region) continue
        const key=venue(p)
        if (!dates.has(key)) {
            // Freeze the sample before checking lookup state, including after failures.
            if (candidates.length>=(region?HOME_LOOKUP_LIMIT:1)) continue
            candidates.push(p)
            dates.set(key,new Set())
        }
        dates.get(key)!.add(p.date)
    }
    const ids=candidates.filter(p=>p.live==='loading').map(p=>p.id)
    const located=candidates.filter(isLocated)
    return {sampled:candidates.length>0,ids,...neighborhood(located,dates)}
}
