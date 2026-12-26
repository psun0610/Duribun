import type { Ornament } from '../pet/const/pet.const'
import type { PetReaction } from '../../types'

export const SECTIONS = ['추천','무료 보상','내 소품','쓰다듬기'] as const
export const reactionNames = {heart:'하트 뿅',wiggle:'뒤돌아 씰룩',spin:'빙글 뾰로롱'} satisfies Record<PetReaction,string>
export const ACCESSORIES = ['cherry','clover','sticker','tiara'] as const satisfies readonly Ornament[]
