import type { Ornament } from '../pet/const/pet.const'

export const SECTIONS = ['추천','무료 보상','내 소품'] as const
export const ACCESSORIES = ['cherry','clover','sticker','tiara'] as const satisfies readonly Ornament[]
