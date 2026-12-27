import type { Place } from '../../types'

export const orderNames = ['최신순', '별점 높은 순', '별점 낮은 순'] as const
export type Order = typeof orderNames[number]
const idOrder = new Intl.Collator('ko', { numeric: true })

// Match the one-decimal score on the card. Neither person's private rating is a fallback.
const sharedScore = ({ myRated, partnerRated, average }: Place) =>
    myRated && partnerRated && typeof average === 'number' && average >= 0.5 && average <= 5
        ? Number(average.toFixed(1)) : null

const recordedTime = (place: Place) => {
    const time = place.recordedAt ? Date.parse(place.recordedAt) : NaN
    return Number.isFinite(time) ? time : -Infinity
}

export const sortVisits = (places: readonly Place[], order: Order) => {
    const rows = places.map(place => ({
        place, recorded: recordedTime(place), score: order === '최신순' ? null : sharedScore(place),
    }))
    rows.sort((a, b) => {
        if (a.score !== b.score) {
            if (a.score === null) return 1
            if (b.score === null) return -1
            return order === '별점 높은 순' ? b.score - a.score : a.score - b.score
        }
        return (b.place.date ?? '').localeCompare(a.place.date ?? '') ||
            b.recorded - a.recorded || idOrder.compare(b.place.id, a.place.id) || b.place.id.localeCompare(a.place.id)
    })
    return rows.map(({ place }) => place)
}
