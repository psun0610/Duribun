import type { Growth } from '../../types'

const milestones = [
    [60,'2단계로 자랐어요'], [120,'손 인사를 배웠어요'],
    [180,'3단계와 행운 클로버'], [240,'별 스티커를 받았어요'],
    [300,'하트 포즈를 배웠어요'], [360,'4단계와 보석 티아라'],
] as const

export type Progress = Pick<Growth,'xp'|'cherry'>
export function growthMoment(before:Progress, now:Progress) {
    const titles:string[] = []
    if (!before.cherry && now.cherry) titles.push('체리 핀을 받았어요')
    for (const [xp,title] of milestones) {
        if (before.xp < xp && xp <= now.xp) titles.push(title)
    }
    return titles.join(' / ')
}
