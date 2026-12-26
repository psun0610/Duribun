import { expect, it } from 'vitest'
import { growthMoment } from './growth.utils'

const at = (xp:number,cherry=true) => ({xp,cherry})

it('celebrates the first actual visit even when registrations already earned XP',()=>{
    expect(growthMoment(at(0,false),at(2,false))).toBe('')
    expect(growthMoment(at(42,false),at(62))).toContain('체리 핀')
    expect(growthMoment(at(42,false),at(62))).toContain('2단계')
})
it('does not replay a migrated or already celebrated milestone',()=>{
    for(const n of [60,120,180,240,300,360]) {
        expect(growthMoment(at(n-1),at(n+4))).toBeTruthy()
        expect(growthMoment(at(n),at(n+2))).toBe('')
    }
    expect(growthMoment(at(360),at(500))).toBe('')
})
