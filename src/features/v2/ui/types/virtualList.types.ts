import type { ReactNode } from 'react'

export type PlaceEntry = { id: string } | { place: { id: string }; rank: number }

export interface VirtualListProps<T extends PlaceEntry> {
    items: T[]
    children: (item: T, index: number) => ReactNode
    className?: string
    columns?: number
    estimate: number
    ordered?: boolean
    retainId?: string
}

export type VirtualEntry = { index: number } | { space: number }

export interface VirtualLayout {
    count: number
    columns: number
    heights: number[]
    gap: number
    top: number
    bottom: number
    focused?: number
}
