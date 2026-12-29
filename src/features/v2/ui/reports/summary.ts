import type { Place } from '../../types'

export const venue = (p:Place) => p.venueId || (p.providerId ? 'k:'+p.providerId : 'visit:'+p.id)
export function newest(rows:Place[]) {
    return [...rows].sort((a,b) => (b.date ?? '').localeCompare(a.date ?? '') ||
        (b.visitTime ?? '').localeCompare(a.visitTime ?? '') || (b.recordedAt ?? '').localeCompare(a.recordedAt ?? ''))
}
export function locations(rows:Place[]) {
    const seen = new Set<string>()
    return newest(rows).filter(row => {
        const key=venue(row)
        if (seen.has(key)) return false
        seen.add(key)
        return true
    })
}
export function stats(rows:Place[]) {
    const dates=new Set<string>(), photos=new Set<string>(), ids=new Set<string>()
    for(const row of rows) {
        if(row.date) dates.add(row.date)
        ids.add(venue(row))
        for(const photo of row.photos ?? []) photos.add(photo.path)
        if(!row.photos?.length && row.thumbnail) photos.add(row.thumbnail)
    }
    return {days:dates.size,places:ids.size,photos:photos.size}
}
export function countAt(elapsed:number,target:number) {
    const ticks=Math.max(0,elapsed)/32
    return Math.min(target,Math.floor(ticks<=10 ? ticks : 10 + 5 * Math.expm1((ticks-10)/5)))
}
export function taste(rows:Place[]) {
    const pairs=locations(rows.filter(p=>p.myRated && p.partnerRated).map(p=>({
        ...p,myRating:p.myRating ?? p.myReview?.rating,partnerRating:p.partnerRating ?? p.partnerReview?.rating,
    })).filter(p=>p.myRating!=null && p.partnerRating!=null))
    const difference=(p:Place)=>Math.abs((p.myRating ?? 0)-(p.partnerRating ?? 0))
    const average=(fn:(p:Place)=>number)=>pairs.length ? pairs.reduce((n,p)=>n+fn(p),0)/pairs.length : 0
    const gap=average(difference)
    const times=new Map<string,number>()
    for(const row of rows) times.set(venue(row),1+(times.get(venue(row)) ?? 0))
    const visits=(p:Place)=>times.get(venue(p)) ?? 0
    const grade=(p:Place)=>((p.myRating ?? 0)+(p.partnerRating ?? 0))/2
    const sorted=[...pairs].sort((a,b)=>grade(b)-grade(a))
    return {
        pairs, gap, grade, visits, difference,
        percent:pairs.length ? Math.max(0,Math.round(100*(1-gap/4.5))) : null,
        mine:average(p=>Number(p.myRating)), other:average(p=>Number(p.partnerRating)),
        alike:pairs.filter(p=>difference(p)<=0.5).length,
        perfect:pairs.filter(p=>grade(p)===5),
        different:pairs.filter(p=>difference(p)>0).sort((a,b)=>difference(b)-difference(a)),
        cafes:sorted.filter(p=>p.category==='cafe'),
        restaurant:sorted.filter(p=>p.category==='restaurant'),
        frequent:locations(rows).filter(p=>visits(p)>1).sort((a,b)=>visits(b)-visits(a)),
        due:rows.filter(p=>!p.myRated),
    }
}
export function monthly(rows:Place[],month:string) {
    const entries=newest(rows.filter(p=>p.date?.startsWith(month+'-')))
    const dates=[...new Set(entries.map(p=>p.date!))]
    const days=dates.map(date=>({date,visits:entries.filter(p=>p.date===date).reverse()}))
    const weekdays=new Map<string,number>()
    for(const date of dates) {
        const name='일월화수목금토'[new Date(date).getUTCDay()]
        weekdays.set(name,1+(weekdays.get(name)??0))
    }
    const most=[...weekdays].sort((a,b)=>b[1]-a[1])[0]
    return {entries,days,most,counts:stats(entries)}
}
