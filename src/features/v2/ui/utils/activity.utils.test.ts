import { describe, expect, it } from 'vitest'
import { activityWeek, groupActivity } from './activity.utils'

describe('성장 기록의 주간 표시',()=>{
    it('이번 해에는 겹치는 연도와 월을 생략한다',()=>{
        expect(activityWeek('2026-12-21','2026-12-26')).toBe('12월 21일~27일')
        expect(activityWeek('2026-11-30','2026-12-26')).toBe('11월 30일~12월 6일')
    })
    it('해가 바뀌는 주 또는 이전 해는 연도를 함께 보여 준다',()=>{
        expect(activityWeek('2026-12-28','2027-01-01')).toBe('2026년 12월 28일~2027년 1월 3일')
        expect(activityWeek('2026-12-21','2027-01-01')).toBe('2026년 12월 21일~27일')
    })
    it('늦게 입력한 방문도 기록에 지정된 주로 묶고 같은 활동을 센다',()=>{
        const first={week:'2026-12-21',kind:'visit',xp:20}
        const earlier={week:'2026-12-14',kind:'review',xp:4}
        const groups=groupActivity([first,earlier,{...first,kind:'snack',xp:2},{...first,xp:2}])
        expect(groups.map(group=>group.week)).toEqual([first.week,earlier.week])
        expect([...groups[0].counts]).toEqual([['visit',2],['snack',1]])
        expect(groupActivity([])).toEqual([])
    })
})
