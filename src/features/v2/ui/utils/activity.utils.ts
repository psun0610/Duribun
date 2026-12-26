import type { Growth } from '../pet/const/rewards.const'
import { dayInKorea } from './journal.utils'

export function activityWeek(week:string,today=dayInKorea()) {
    const monday = new Date(week+'T00:00:00Z')
    if (!Number.isFinite(monday.valueOf())) return week
    const sunday = new Date(monday)
    sunday.setUTCDate(monday.getUTCDate()+6)
    const nextYear = sunday.getUTCFullYear() !== monday.getUTCFullYear()
    const year = nextYear || monday.getUTCFullYear() !== Number(today.slice(0,4))
    const label = (date:Date,year:boolean,month:boolean) =>
        (year ? date.getUTCFullYear()+'년 ' : '') + (month ? (date.getUTCMonth()+1)+'월 ' : '') + date.getUTCDate()+'일'
    return label(monday,year,true)+'~'+label(sunday,nextYear,sunday.getUTCMonth()!==monday.getUTCMonth())
}

// The API returns recent events in posting order, including backdated visits.
export function groupActivity(recent:Growth['recent']) {
    const weeks = new Map<string,Map<string,number>>()
    for (const {kind,week} of recent) {
        const counts = weeks.get(week) ?? new Map<string,number>()
        counts.set(kind,(counts.get(kind) ?? 0)+1)
        weeks.set(week,counts)
    }
    return Array.from(weeks,([week,counts])=>({week,counts}))
}
