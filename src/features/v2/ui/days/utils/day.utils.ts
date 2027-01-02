import { todayKST } from '@/features/profile/utils/birthday'
import type { DayInput, Notes } from '../../../days/days.types'
import type { Place } from '../../../types'
import { formatDay, formatVisitDay } from '../../utils/journal.utils'
import { placeRegion } from '../../utils/places.utils'
import type { Mode } from '../types/day.types'
import { sortVisits, type Order, type dayOrders } from '../../utils/footprintSort'
import type { Day, DayPhoto, GalleryItem } from '../types/day.types'

export const venue = (place:Place) => place.venueId || place.providerId || place.id

export function uniquePlaces(visits:Place[]) {
    const seen = new Set<string>()
    return visits.filter(place=>{
        const id=venue(place)
        if (seen.has(id)) return false
        seen.add(id)
        return true
    })
}

// Location lookups are demand-driven. A date title must work even when no map pin is requested.
export function dayTitle(day:Day) {
    const title=day.note?.title?.trim()
    if(title) return title
    if(!day.date)return '함께한 데이트'
    const [,month,date]=day.date.split('-').map(Number)
    return month+'월 '+date+'일 데이트'
}

export function dayPlaces(items:Place[]) {
    return uniquePlaces(items).map(place=>{
        const authored=place.userPlaceName?.trim()
        if(authored)return authored
        const name=[place.name,place.liveName].map(n=>n?.trim()).find(n=>n && n!=='카카오맵 장소' && n!=='미상')
        return name || '이름 없는 장소'
    }).join(', ')
}

export const dayReference = (date:string) => date && date < todayKST() ? '이날' : '오늘'

export function dayLabel(date:string, today?:string) {
    if (!date) return formatDay(null)
    return (today ? formatVisitDay(date,today) : formatDay(date))+' '+'일월화수목금토'[new Date(date+'T00:00:00Z').getUTCDay()]+'요일'
}

export function regionLabel(items:Place[]) {
    for (const place of items) {
        if (place.userRegionCode) return place.userRegionCode
        const area = place.address?.match(/[가-힣]+(?:동|읍|면)(?= |$)/)?.[0] || placeRegion(place)
        if (area && !area.includes('미상')) return area
    }
    return ''
}

// Preserve the order selected in the diary. Skip unclassified visits once resolved.
export const dayScene = (items: Place[], resolving=true) => {
    for (const place of items) {
        if (resolving && place.category==='pending' && place.live==='loading') return 'loading'
        if (place.category === 'restaurant') return 'meal'
        if (place.category === 'cafe') return 'cafe'
        if (place.category === 'activity') return 'play'
    }
    return 'park'
}

export function inTimeOrder(items:Place[],order:string[] = []) {
    const positions = new Map(order.map((id,i)=>[id,i]))
    return [...items].sort((a,b)=>
        Number(!a.visitTime)-Number(!b.visitTime) ||
        (positions.get(a.id) ?? Infinity)-(positions.get(b.id) ?? Infinity) ||
        (a.visitTime || '').localeCompare(b.visitTime || '') ||
        a.id.localeCompare(b.id, 'ko', {numeric:true}))
}

// Keep the first sorted visit's slot even when a later visit supplies the cover.
// Only use photos returned for this viewer. A thumbnail alone grants no access.
export function sortFootprints(visits:Place[],mode:Mode,order:Order,scores:ReadonlyMap<string,number>) {
    const grouped=mode==='장소별'||mode==='지역별'||mode==='북마크'
    // Keep every visit until the gallery has chosen the visible cover for each venue.
    const records=grouped ? uniquePlaces(sortVisits(visits,'최신순')) : visits
    return sortVisits(records,order,grouped || mode==='갤러리' ? scores : undefined)
}

export function galleryPhotos(visits:readonly Place[]):GalleryItem[] {
    const choices = new Map<string,GalleryItem>()
    for (const visit of visits) {
        const key = venue(visit)
        const current = choices.get(key)
        if (current?.cover) continue
        const photos = visit.photos ?? []
        const cover = photos.find(photo=>photo.cover)
        if (current?.path && !cover) continue
        const selected = cover ?? photos.find(photo=>photo.path===visit.thumbnail) ?? photos[0]
        if (selected) choices.set(key,{...selected,visit})
        else if (!current) choices.set(key,{id:'place:'+key,visit,path:null})
    }
    return Array.from(choices.values())
}

export function photosFor(visits:Place[],cover?:string|null):DayPhoto[] {
    const out:DayPhoto[]=[]
    for (const place of visits) {
        for (const photo of place.photos ?? []) {
            if (photo.id===cover) out.unshift({...photo,visit:place})
            else out.push({...photo,visit:place})
        }
    }
    return out
}

export function daysFrom(visits:Place[], notes:Notes, order:typeof dayOrders[number]='최신순'): Day[] {
    const byDate=new Map<string,Place[]>()
    for (const place of visits) {
        if (place.kind!=='visited') continue
        const key=place.date ?? ''
        const values=byDate.get(key)
        if (values) values.push(place)
        else byDate.set(key,[place])
    }
    const dates=[...byDate.keys()].filter(Boolean).sort()
    if (order==='최신순') dates.reverse()
    if (byDate.has('')) dates.push('')
    return dates.map(date=>{
        const note=notes[date]
        const items=inTimeOrder(byDate.get(date) ?? [],note?.order)
        return {id:date||'unknown',date,items,note,size:uniquePlaces(items).length,photos:photosFor(items,note?.cover)}
    })
}

export function editNote(day:Day, title:string, line:string, cover:string|null|undefined, manual:boolean, items:Place[]):DayInput {
    return {
        date:day.date, revision:day.note?.revision ?? 0,
        title:title.trim(),line:line.trim(),cover,
        order:manual ? items.map(p=>p.id) : [],
        visits:items.map(p=>({id:p.id,version:p.version,time:p.visitTime || null})),
    }
}

export function stepPosition(items:Place[],index:number,delta:number) {
    const next=[...items]
    next.splice(index+delta,0,...next.splice(index,1))
    return next
}
