import type { Session } from './ui.types'
import type { PetReaction } from '../../types'
import type { Growth } from '../pet/const/rewards.const'
import type { Ornament, Pose } from '../pet/const/pet.const'
import type { SECTIONS } from '../const/wardrobe.const'

export interface GrowthActivityProps {
    hasTrial?: boolean
    growth: Growth
}
export interface WardrobePageProps {
    session: Session
    back: () => void
}
export interface WardrobeProps extends GrowthActivityProps {
    session: Session
}
export interface RackProps extends GrowthActivityProps {
    section: Exclude<Section,'쓰다듬기'>
    item: Ornament
    select: (item:Ornament) => void
    busy: boolean
}
export interface Draft {
    item: Ornament
    pose: Pose
    reaction: PetReaction
    revision: number
}
export type Section = typeof SECTIONS[number]
