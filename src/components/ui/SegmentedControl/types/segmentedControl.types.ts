import type { HTMLAttributes, KeyboardEvent, ReactNode } from 'react'

export interface SegmentedControlOption<T extends string | number = string> {
    icon?: ReactNode
    label: ReactNode
    ariaLabel?: string
    value: T
}

export interface SegmentedControlProps<T extends string | number = string> extends Omit<HTMLAttributes<HTMLDivElement>,'onChange'> {
    ariaLabel: string
    variant?: 'default' | 'neutral' | 'custom'
    disabled?: boolean
    onChange: (value: T) => void
    onOptionKeyDown?: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void
    options: readonly SegmentedControlOption<T>[]
    value: T | null
}
