import type { ReactNode } from 'react'

export interface SetupFrameProps {
    children: ReactNode
    pose?: 'hello' | 'letter' | 'trip'
    choosing?: boolean
    invitation?: boolean
    busy: boolean
    back?: () => void
    logout?: () => Promise<void>
}
