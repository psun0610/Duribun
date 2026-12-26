import { expect, it } from 'vitest'
import type { Growth } from '../pet/const/rewards.const'
import { collection,currentOutfit,differs } from './wardrobe.utils'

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

it('defaults older outfits to heart and keeps poses when changing reactions',()=>{
    const outfit=currentOutfit(profile)
    expect(outfit).toEqual({item:'cherry',pose:'wave',revision:1,reaction:'heart'})
    expect(differs(outfit,{...outfit,reaction:'wiggle'})).toBe(true)
    expect(differs(outfit,{...outfit,revision:2})).toBe(false)
    expect(currentOutfit({...profile,reaction:'spin'})).toEqual({...outfit,reaction:'spin'})
    expect(collection('쓰다듬기',profile)).toHaveLength(0)
})
