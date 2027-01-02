import { dayInKorea } from './journal.utils'
import { placeName } from './places.utils'
import type { PushItem, PushState } from '../../pushClient'
import type { Place } from '../../types'
import type { NewActivities, PushDestination, SeenSubject } from '../types/push.types'
import type { Entry, Tab } from '../types/ui.types'

const isPick = (kind:number) => kind===1 || kind===5

export const newActivities = (items: PushItem[] = []): NewActivities => {
    const reviews = new Set<string>()
    const turns = new Set<string>()
    const picks = new Set<string>()
    const candidates = new Set<string>()
    for (const item of items) {
        if (!item.target) continue
        if (item.kind === 2) turns.add(item.target)
        if (item.kind === 3) reviews.add(item.target)
        if (isPick(item.kind)) picks.add(item.target)
        if (item.kind === 5) candidates.add(item.target)
    }
    return { reviews, turns, picks, candidates }
}

export const hasNew = (activities: NewActivities, tab: Tab) =>
    (tab === 'home' && activities.turns.size > 0) ||
    (tab === 'wish' && activities.picks.size > 0)

// The read request can finish while an older state snapshot is still in flight.
// Compare event IDs, not place IDs: a later event at the same place is distinct.
export const reconcileReads = (state: PushState, confirmed: Set<string>): PushState =>
    confirmed.size ? {...state, unread: state.unread.filter(event => !confirmed.has(event.id))} : state

export const matchesSeen = (event: PushItem, shown: SeenSubject) =>
    !!shown.target && event.target === shown.target &&
    (shown.kind==='pick' ? isPick(event.kind) : event.kind===shown.kind)

// A review is acknowledged by opening the corresponding visit. A list row
// or an unavailable/withdrawn review is never enough to acknowledge one.
export const detailActivity = (place: Place) => {
    if (place.kind === 'candidate') return 'pick' as const
    if (place.kind !== 'visited' || !place.partnerRated) return 0
    if (!place.myRated) return 2
    return place.myReview && place.partnerReview ? 3 : 0
}

export const pushEntry = (push: PushDestination | null): Entry | null => {
    if (!push) return null
    const {kind, targets} = push
    if (kind === 7 || kind === 6) return {push, tab: 'me'}
    if (!targets.length) return null
    if (kind === 1 && targets.length > 1) return {push, tab: 'wish'}
    if (![1, 2, 3].includes(kind)) return null
    if (targets.length > 1) return {push, tab: 'home'}
    return {push, tab: kind === 1 ? 'wish' : 'home', id: targets[0], write: kind === 2}
}

// The state endpoint returns newest first. Match against the current account's
// visible visits before showing the bell count or rendering a review row.
export const unreadReviews = (visits: Place[], reviews?: Set<string>, targets?: string[]) => {
    if (!reviews?.size) return []
    const allowed = targets && new Set(targets)
    const visible = new Map(visits.map(place => [place.id, place]))
    const result: Place[] = []
    for (const id of reviews) {
        if (allowed && !allowed.has(id)) continue
        const place = visible.get(id)
        if (place?.kind === 'visited' && place.myRated && place.partnerRated) result.push(place)
    }
    return result
}

// Always filter against the latest authorized list, never notification content.
export const reviewBatch = ({kind, targets}: PushDestination, visits: Place[]) => {
    const ids = new Set(targets)
    return visits.filter(place => ids.has(place.id) && place.kind === 'visited' &&
        place.partnerRated && (kind === 3 ? place.myRated : kind === 2 && !place.myRated))
}

export const inboxKinds = [1,2,3,5,6,7,8,9,10] as const
export type InboxKind = typeof inboxKinds[number]
export type InboxRow = {id:string;kind:InboxKind;subject?:Place}

// Preserve the server's newest-first order. Only resolve targets from this couple's lists.
export function inboxRows(items:PushItem[] = [], visits:Place[], picks:Place[]) {
    const rows:InboxRow[]=[]
    if (!items.length) return rows
    const places=new Map([...visits,...picks].map(place=>[place.id,place]))
    for(const {id,kind,target} of items) {
        if(kind===6 || kind===7 || kind===8 || kind===9 || kind===10) {
            rows.push({id,kind})
            continue
        }
        const subject=target && places.get(target)
        if(!subject)continue
        if((kind===1 || kind===5) && subject.kind==='candidate' && subject.partner && subject.mine===(kind===1))
            rows.push({id,kind,subject})
        if((kind===2 || kind===3) && subject.kind==='visited' && subject.partnerRated && subject.myRated===(kind===3))
            rows.push({id,kind,subject})
    }
    return rows
}

export function notificationTime(iso:string | undefined, now:number) {
    if(!iso)return null
    const time=Date.parse(iso)
    if(!Number.isFinite(time))return null
    const minutes=Math.floor((now-time)/60000)
    if(minutes<1)return '방금'
    if(minutes<60)return minutes+'분 전'
    if(minutes<1440)return Math.floor(minutes/60)+'시간 전'
    return Math.floor(minutes/1440)+'일 전'
}

export type InboxMeta = {
    revision?:number|null
    priorName?:string
    changedName?:string
    milestoneDay?:string
}
type Emphasis = {bold:string}
type Preview = {line:(string|Emphasis)[];quote?:string}

function hasBatchim(name:string, exceptRieul=false) {
    const last=name.trim().slice(-1)
    if(/[가-힣]/.test(last)){
        const final=(last.charCodeAt(0)-44032)%28
        return final!==0 && !(exceptRieul && final===8)
    }
    return (exceptRieul?/[036]/:/[013678]/).test(last)
}

function objectParticle(name:string) {
    return hasBatchim(name)?'을':'를'
}

export function inboxPreview({kind,subject}:InboxRow,partner:string,meta:InboxMeta={},now=Date.now()):Preview {
    const actor={bold:partner}
    const name=subject && (subject.live!=='loading'||subject.userPlaceName) ? placeName(subject) : ''
    const venue={bold:name}
    const at=name?[venue,'에 ']:[]
    switch(kind){
        case 1: return {line:name?['둘 다 ',venue,objectParticle(name)+' 픽했어요.']:['둘 다 가고 싶은 곳이 생겼어요.']}
        case 5: return {line:[actor,'님이 데이트 픽에 ',...(name?[venue,objectParticle(name)+' ']:['새 장소를 ']),'추가했어요.']}
        case 2: return {line:[actor,'님이 ',...at,'먼저 후기를 남겼어요.']}
        case 3: {
            if(!subject?.myRated || !subject.partnerRated)return {line:['후기를 확인해 보세요.']}
            const quote=subject.partnerReview?.comment?.trim() || subject.partnerPreview?.trim()
            if(quote)return {line:[actor,'님이 ',...at,'남긴 후기예요.'],quote:quote.replace(/\s+/g,' ')}
            const score=subject.partnerReview?.rating ?? subject.partnerRating
            return score!=null ? {line:[actor,'님이 ',...at,score.toFixed(1)+'점을 남겼어요.']}
                : {line:name?[venue,'에서 쓴 두 사람의 후기가 열렸어요.']:['두 사람의 후기가 열렸어요.']}
        }
        case 6: {
            const {milestoneDay,revision}=meta
            if(!milestoneDay || revision==null)return {line:['우리 기념일을 확인해 보세요.']}
            const milestone={bold:revision===0?'100일':revision+'주년'}
            const today=dayInKorea(now)
            const tomorrow=dayInKorea(now+86400000)
            if(milestoneDay!==today && milestoneDay!==tomorrow)
                return {line:['우리의 ',milestone,' 기념일 알림이에요.']}
            return {line:[milestoneDay===today?'오늘은 ':'내일은 ',revision===0?'우리가 만난 지 ':'우리의 ',milestone,milestoneDay===today?'이에요!':'이에요.']}
        }
        case 7: return meta.revision===1 ? {line:[actor,'님이 커플 연결 끊기를 신청했어요.']}
            : meta.revision===2 ? {line:[actor,'님이 연결 끊기 신청을 취소했어요.']} : {line:['커플 연결 상태가 바뀌었어요.']}
        case 8: return {line:[actor,'님이 프로필 사진을 바꿨어요.']}
        case 9: return meta.priorName && meta.changedName ?
            {line:[{bold:meta.priorName},'님이 닉네임을 ‘',{bold:meta.changedName},hasBatchim(meta.changedName,true)?'’으로 바꿨어요.':'’로 바꿨어요.']} :
            {line:[actor,'님이 닉네임을 바꿨어요.']}
        case 10: return {line:[actor,'님이 처음 만난 날을 변경했어요.']}
    }
}
