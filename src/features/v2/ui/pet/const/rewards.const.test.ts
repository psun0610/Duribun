import { expect, it } from 'vitest'
import { costs, nextReward, required } from './rewards.const'

it('names the next reward without showing numeric experience or percentages',()=>{
    for (const xp of [0,59,60,120,180,240,300,359,360,500]) {
        expect(nextReward({xp,cherry:true})).not.toMatch(/\d|XP|%/)
    }
    expect(nextReward({xp:60,cherry:true})).toContain('손 인사')
    expect(nextReward({xp:360,cherry:true})).toBe('모든 보상을 받았어요')
})

it('keeps the actual unlock thresholds and separate first visit condition',()=>{
    for (const id of ['wave','clover','sticker','special','tiara'] as const) {
        expect(required(id,{xp:costs[id]-1,cherry:true})).toBe('잠김')
        expect(required(id,{xp:costs[id],cherry:true})).toBe('')
    }
    expect(required('cherry',{xp:360,cherry:false})).toBe('첫 방문')
    expect(required('cherry',{xp:0,cherry:true})).toBe('')
    expect(nextReward({xp:0,cherry:false})).toContain('체리 핀')
    for (const item of ['backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses'] as const) {
        expect(required(item,{xp:0,cherry:false})).toBe('')
    }
})
