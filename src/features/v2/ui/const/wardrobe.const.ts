import type { Ornament } from '../pet/const/pet.const'
import type { PetReaction } from '../../types'

export const SECTIONS = ['추천','무료 보상','내 소품','쓰다듬기'] as const
export const reactionNames = {heart:'하트 뿅',wiggle:'뒤돌아 씰룩',spin:'빙글 뾰로롱'} satisfies Record<PetReaction,string>
export const ACCESSORIES = ['cherry','clover','sticker','tiara'] as const satisfies readonly Ornament[]
export const TRAVEL_ACCESSORIES = [
    'backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses',
] as const satisfies readonly Ornament[]
export const GIFTS = ['pudding','crown'] as const satisfies readonly Ornament[]
export const TREAT_ACCESSORIES = [...GIFTS,'whiskers','rice'] as const satisfies readonly Ornament[]
export const rewardLabels = {
    cherry:'첫 방문', clover:'3단계 달성', sticker:'클로버 다음', tiara:'4단계 달성',
    wave:'새 표정 다음', special:'별 스티커 다음',
} as const
