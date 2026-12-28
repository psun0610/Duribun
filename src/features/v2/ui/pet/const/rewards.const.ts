import type { Result } from '../../../types'
import type { Ornament, Pose } from './pet.const'

export type Growth = NonNullable<Result['growth']>
type Progress = Pick<Growth,'xp'|'sharedXp'|'cherry'|'milkDays'|'visitsForRice'>
export const poses = {none:'기본',wave:'손 인사',special:'하트 포즈'} as const
export const costs = {
    none:0, cherry:0, wave:120, clover:180, sticker:240, special:300, tiara:360,
    pudding:0, crown:0, whiskers:0, rice:0,
    backpack:0, camera:0, trailPack:0, filmCamera:0, starPack:0, peachCamera:0, sunglasses:0,
} satisfies Record<Ornament | Pose,number>

const TREAT_GOALS = {
    whiskers: {field:'milkDays', total:3, unit:'일', label:'우유', hint:'둘이 쿠키와 우유를 챙긴 날'},
    rice: {field:'visitsForRice', total:2, unit:'곳', label:'식당', hint:'서로 다른 음식점 방문'},
} as const

const treatCondition = (id:'whiskers' | 'rice', growth:Progress, detail:boolean) => {
    const {field,total,unit,label,hint} = TREAT_GOALS[id]
    const count = growth[field] ?? 0
    return count >= total ? '' : `${detail ? hint : label} ${count}/${total}${unit}`
}

export const accessoryHint = (id:Ornament, growth:Progress) =>
    id==='whiskers' || id==='rice' ? treatCondition(id,growth,true) : ''

export const required = (id:Ornament | Pose, growth:Progress) => {
    if (id==='whiskers' || id==='rice') return treatCondition(id,growth,false)
    if (id==='cherry') return growth.cherry ? '' : '첫 방문'
    return (growth.sharedXp ?? growth.xp) < costs[id] ? '잠김' : ''
}

const milestones = [
    [60,'새 표정'], [120,poses.wave], [180,'행운 클로버'], [240,'별 스티커'],
    [300,poses.special], [360,'보석 티아라'],
] as const

export const nextReward = ({xp,cherry,milkDays,visitsForRice}:Progress) => {
    if (!cherry) return '첫 방문 선물은 체리 핀이에요'
    const next = milestones.find(([at]) => xp < at)
    if (next) return '다음 보상은 '+next[1]
    return milkDays !== undefined || visitsForRice !== undefined ? '성장 보상을 모두 받았어요' : '모든 보상을 받았어요'
}

export const activities:Record<string,string> = {
    register:'새 장소 등록', visit:'방문', review:'둘이 쓴 후기', snack:'간식', catch:'공놀이',
    streak:'연속 방문', return:'다시 만난 날', legacy:'기존 성장 기록',
}
