import type { Category } from '../../types'
import type { CollectionProps } from './ui.types'

export type RankingBy = 'average' | 'mine' | 'partner'
export type RankingPeriod = 'all' | 'year' | 'month'

export interface RankingProps extends Omit<CollectionProps, 'open'> {
    initialCategory: Category
}

export interface RankingPeriodProps {
    value: RankingPeriod
    onChange: (value: RankingPeriod) => void
}
