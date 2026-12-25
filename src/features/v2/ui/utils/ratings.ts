import type { Review } from '../../types'

export const meanScore = (values: number[]) => values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) * 10 / values.length) / 10 : 0

export const scoreAt = (ratio: number) => Math.min(5, Math.max(0.5, Math.ceil(ratio * 10) / 2))

export const scoreRows = (mine: Review, other?: Review | null) => {
    const left = new Map(mine.metrics.map(m => [m.label, m.score]))
    const right = new Map(other?.metrics.map(m => [m.label, m.score]))
    return Array.from(new Set([...left.keys(), ...right.keys()]), label =>
        ({ label, mine:left.get(label), other:right.get(label) }))
}
