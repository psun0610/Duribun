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

export const inboxKinds = [1,2,3,5,6,7] as const
export type InboxKind = typeof inboxKinds[number]
export type InboxRow = {id:string;kind:InboxKind;subject?:Place}

// Preserve the server's newest-first order. Only resolve targets from this couple's lists.
export function inboxRows(items:PushItem[] = [], visits:Place[], picks:Place[]) {
    const rows:InboxRow[]=[]
    if (!items.length) return rows
    const places=new Map([...visits,...picks].map(place=>[place.id,place]))
    for(const {id,kind,target} of items) {
        if(kind===6 || kind===7) {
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
