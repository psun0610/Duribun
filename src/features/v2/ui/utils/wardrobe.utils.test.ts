import { expect, it } from 'vitest'
import type { Growth } from '../pet/const/rewards.const'
import { collection } from './wardrobe.utils'

const profile:Growth = {
    xp:200, cherry:true, revision:1, item:'cherry', pose:'wave', snack:false,
    weekly:{visits:1, registered:false, reviewed:false, snacked:false}, recent:[],
}

it('keeps every free reward in recommended, starting with the next to unlock',()=>{
    expect(collection('추천',profile)).toEqual(['sticker','clover','cherry','tiara'])
    expect(collection('무료 보상',profile)).toEqual(['cherry','clover','sticker','tiara'])
    expect(collection('내 소품',profile)).toEqual(['cherry','clover'])
})

it('only lists a cherry pin after the first visit, regardless of XP',()=>{
    expect(collection('내 소품',{...profile,xp:0,cherry:false})).toEqual([])
    expect(collection('내 소품',{...profile,xp:0})).toEqual(['cherry'])
    expect(collection('내 소품',{...profile,xp:380,cherry:false})).toEqual(['clover','sticker','tiara'])
})
