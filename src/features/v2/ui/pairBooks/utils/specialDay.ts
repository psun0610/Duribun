import type {Moment} from '../types/books.types'

export function specialDay(day:string, mine?:string|null, other?:string|null, start?:string|null):Moment|null {
    const year=day.slice(0,4)
    const leap=new Date(year+'-02-29T00:00:00Z').getUTCMonth()===1
    const matches=(md?:string|null)=>md && (md==='02-29' && !leap?'02-28':md)===day.slice(5)
    if(matches(mine))return {kind:'birthday',i:0}
    if(matches(other))return {kind:'birthday',i:1}
    if(start && start<day && (matches(start.slice(5)) || Date.parse(day)-Date.parse(start)===99*86400000))
        return {kind:'couple',i:0}
    return null
}
