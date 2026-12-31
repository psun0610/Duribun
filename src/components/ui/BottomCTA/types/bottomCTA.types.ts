import type { ReactNode } from 'react'

export interface BottomCTAProps {
    children: ReactNode
    className?: string
    fixed?: boolean
    layout?: 'stack' | 'row'
    as?: 'div' | 'footer'
    hasSafeAreaPadding?: boolean
}

export type FixedBottomCTAProps = Omit<BottomCTAProps,'fixed'>
export type DoubleCTAProps = Omit<BottomCTAProps,'children'> & {
    leftButton: ReactNode
    rightButton: ReactNode
}
