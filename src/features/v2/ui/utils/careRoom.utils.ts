import type { DailyCare } from '../types/careRoom.types'
import { WEEKLY_TREATS } from '../const/careRoom.const'

// The day number already reflects the couple's Korean calendar date.
export const careDate = (dayNumber: number) => {
    const date = new Date(dayNumber * 86_400_000)
    const index = (dayNumber + 3) % 7
    const [weekday, food, label] = WEEKLY_TREATS[index]
    return { index, food, label, title: (date.getUTCMonth()+1)+'월 '+date.getUTCDate()+'일 '+weekday+'요일' }
}

export const dailyLogs = ({day, actor}: Pick<DailyCare, 'day' | 'actor'>) => day.events
    .filter(event => event.actor === actor)
    .filter((event, index, all) => all.findIndex(e => e.kind === event.kind) === index)

export const earnedCombo = (day: DailyCare['day']) => day.events.some(event => event.kind === 'catch')

export const insidePet = (rect: Pick<DOMRect,'left'|'top'|'width'|'height'>, x:number, y:number) => {
    const {left,top,width,height}=rect
    if (!width || !height) return false
    return Math.hypot((x-left-width/2)/(width/2+8), (y-top-height/2)/(height/2+8)) <= 1
}
