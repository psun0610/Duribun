import type { Category, Place } from '../../types'
import { rankPlaces } from './ranking.utils'

export const podium = (places: Place[], category: Category) => {
    const leaders = rankPlaces(places,category).filter(row => row.rank <= 3)
    // Show tied places separately while they fit. Never crop a tie at the third card.
    const counts = new Map<number,number>()
    for (const {rank} of leaders) counts.set(rank,(counts.get(rank) ?? 0) + 1)
    return leaders.flatMap((row,index) => {
        const count = counts.get(row.rank) ?? 1
        const grouped = leaders.length > 3 && count > 1
        if (grouped && row.rank === leaders[index-1]?.rank) return []
        return [{...row,tied:count > 1,extra:grouped ? count-1 : 0}]
    })
}
