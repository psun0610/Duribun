import type { Category } from '../../types'
import type { CollectionProps } from './ui.types'

export interface PodiumProps extends Pick<CollectionProps,'session'|'data'|'detail'> {
    category: Category
    select: (category: Category) => void
    open: () => void
}
