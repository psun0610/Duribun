import type { ReactNode } from 'react'

export type EmptyStateProps = {
    action?: ReactNode
    className?: string
    description: string
} & (
    | {variant?: 'default'; icon: ReactNode; title: string}
    | {variant: 'compact'; icon?: ReactNode; title?: string}
)
