import type { ReactNode, Ref } from 'react'
import type { PlaceCardProps } from './ui.types'

export interface PlaceSummaryProps extends PlaceCardProps {
    variant: 'review' | 'receipt' | 'pick'
    children?: ReactNode
    ref?: Ref<HTMLDivElement>
}
