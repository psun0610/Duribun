import type { Result } from '../../../types'
import type { Ornament, Pose } from './pet.const'

export type Growth = NonNullable<Result['growth']>
type Progress = Pick<Growth,'xp'|'cherry'>
export const poses = {none:'기본',wave:'손 인사',special:'하트 포즈'} as const
export const costs = {none:0, cherry:0, wave:120, clover:180, sticker:240, special:300, tiara:360}
export const required = (id:Ornament | Pose, growth:Progress) =>
    id==='cherry' ? growth.cherry ? '' : '첫 방문' : growth.xp < costs[id] ? '잠김' : ''

const milestones = [
    [60,'새 표정'], [120,poses.wave], [180,'행운 클로버'], [240,'별 스티커'],
    [300,poses.special], [360,'보석 티아라'],
] as const

export const nextReward = ({xp,cherry}:Progress) => {
    if (!cherry) return '첫 방문 선물은 체리 핀이에요'
    const next = milestones.find(([at]) => xp < at)
    return next ? '다음 보상은 '+next[1] : '모든 보상을 받았어요'
}

export const activities:Record<string,string> = {
    register:'새 장소 등록', visit:'방문', review:'둘이 쓴 후기', snack:'간식',
    streak:'연속 방문', return:'다시 만난 날', legacy:'기존 성장 기록',
}
