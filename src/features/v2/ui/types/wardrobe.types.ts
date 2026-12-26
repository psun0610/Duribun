import type { Session } from './ui.types'
import type { Growth } from '../pet/const/rewards.const'
import type { Ornament, Pose } from '../pet/const/pet.const'
import type { SECTIONS } from '../const/wardrobe.const'

export interface GrowthActivityProps {
    growth: Growth
}
export interface WardrobePageProps {
    session: Session
    back: () => void
}
export interface WardrobeProps extends GrowthActivityProps {
    session: Session
}
export interface Draft {
    item: Ornament
    pose: Pose
    revision: number
}
export type Section = typeof SECTIONS[number]
