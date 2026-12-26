import type { Session } from './ui.types'
import type { Growth } from '../pet/const/rewards.const'

export interface GrowthActivityProps {
    growth: Growth
}
export interface WardrobePageProps {
    session: Session
    back: () => void
}
