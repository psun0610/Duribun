import type { Category } from '../../types'
import type { CollectionProps } from './ui.types'
import type { rankPlaces } from '../utils/ranking.utils'

export type RankingBy = 'average' | 'mine' | 'partner'
export type RankingPeriod = 'all' | 'year' | 'month'

export interface RankingProps extends Omit<CollectionProps, 'open'> {
    initialCategory: Category
}

export interface RankingListProps extends Pick<RankingProps, 'session' | 'detail'> {
    rows: ReturnType<typeof rankPlaces>
    today: string
    period: RankingPeriod
    paired: boolean
    scoreLabel: string | undefined
    reset: () => void
}

export interface RankingPeriodProps {
    value: RankingPeriod
    onChange: (value: RankingPeriod) => void
}
