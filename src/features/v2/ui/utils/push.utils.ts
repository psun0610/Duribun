import type { PushItem } from '../../pushClient'
import type { Place } from '../../types'
import type { NewActivities, PushDestination, SeenSubject } from '../types/push.types'
import type { Entry, Tab } from '../types/ui.types'

export const newActivities = (items: PushItem[] = []): NewActivities => {
    const reviews = new Set<string>()
    const picks = new Set<string>()
    const candidates = new Set<string>()
    for (const item of items) {
        if (!item.target) continue
        if (item.kind === 2 || item.kind === 3) reviews.add(item.target)
        if (item.kind === 1 || item.kind === 5) picks.add(item.target)
        if (item.kind === 5) candidates.add(item.target)
    }
    return { reviews, picks, candidates }
}

export const hasNew = (activities: NewActivities, tab: Tab) =>
    (tab === 'home' && activities.reviews.size > 0) ||
    (tab === 'wish' && activities.picks.size > 0)

export const matchesSeen = (event: PushItem, shown: SeenSubject) =>
    event.kind === shown.kind && !!shown.target && event.target === shown.target

// A review is acknowledged by opening the corresponding visit. A list row
// or an unavailable/withdrawn review is never enough to acknowledge one.
export const detailActivity = (place: Place) => {
    if (place.kind === 'candidate' && place.partner) return place.mine ? 1 : 5
    if (place.kind !== 'visited' || !place.partnerRated) return 0
    if (!place.myRated) return 2
    return place.myReview && place.partnerReview ? 3 : 0
}

export const pushEntry = (push: PushDestination | null): Entry | null => {
    if (!push) return null
    const {kind, targets} = push
    if (kind === 7 || kind === 6) return {push, tab: 'me'}
    if (!targets.length) return null
    if (kind === 5 || (kind === 1 && targets.length > 1)) return {push, tab: 'wish'}
    if (![1, 2, 3].includes(kind)) return null
    if (targets.length > 1) return {push, tab: 'home'}
    return {push, tab: kind === 1 ? 'wish' : 'home', id: targets[0], write: kind === 2}
}

// Always filter against the latest authorized list, never notification content.
export const reviewBatch = ({kind, targets}: PushDestination, visits: Place[]) => {
    const ids = new Set(targets)
    return visits.filter(place => ids.has(place.id) && place.kind === 'visited' &&
        place.partnerRated && (kind === 3 ? place.myRated : kind === 2 && !place.myRated))
}
