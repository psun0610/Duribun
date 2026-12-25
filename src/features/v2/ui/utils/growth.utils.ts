import type { Result } from '../../types'
import { STAGES } from '../const/journal.const'

export type GrowthStage = typeof STAGES[number]

// A blocked or full site store should still allow one celebration this session.
const seen = new Map<string, number>()

export const claimGrowth = (state: Result, id: string, visits?: Result): GrowthStage | undefined => {
    if (!state.self?.id || !state.coupleId || !visits?.ok ||
        !visits.items?.some(place => place.id === id && place.kind === 'visited')) return
    const count = visits.items.length
    const stage = STAGES.find(([limit]) => limit === count)
    if (!stage) return
    const key = 'duribun.growth.' + state.self.id + '.' + state.coupleId
    let highest = seen.get(key) ?? 0
    try {
        highest = Math.max(highest, Number(localStorage.getItem(key)) || 0)
        if (count > highest) localStorage.setItem(key, String(count))
    } catch { /* use in-memory progress */ }
    seen.set(key, Math.max(highest, count))
    if (count > highest) return stage
}
