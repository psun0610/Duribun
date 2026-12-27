import { expect, it } from 'vitest'
import type { Growth } from '../pet/const/rewards.const'
import { collection,currentOutfit,differs,unclaimed,unlockLabel } from './wardrobe.utils'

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

const room:Growth = {
    ...profile, revision:10,outfitVersion:3,visitsForRice:1,milkDays:2,gifts:[],
    care:{actor:0,date:1,kind:'cookie',day:{cookie:null,milk:false,special:[false,false],events:[]}},
}

const travel=['backpack','camera','trailPack','filmCamera','starPack','peachCamera','sunglasses'] as const

it('includes all seven travel accessories in the closet and recommendations without XP, visits or a claim',()=>{
    const first:Growth={...room,item:'none',pose:'none',xp:0,cherry:false,milkDays:0,visitsForRice:0}
    expect(collection('내 소품',first)).toEqual(travel)
    expect(collection('추천',first)).toEqual([...travel,'pudding','crown'])
    for (const item of travel) {
        expect(unclaimed(item,first)).toBeUndefined()
        expect(unlockLabel(item,first,true)).toBe('')
        expect(collection('무료 보상',first)).not.toContain(item)
        expect(currentOutfit({...first,item})).toEqual({...currentOutfit(first),item})
    }
})

it('keeps shop previews separate from receiving a gift and equipping it',()=>{
    expect(collection('추천',room)).toEqual([...travel,'pudding','crown'])
    expect(collection('내 소품',room)).toEqual([...travel,'cherry','clover'])
    expect(unclaimed('pudding',room)).toBe('pudding')
    const received={...room,gifts:['pudding'],revision:11}
    expect(unclaimed('pudding',received)).toBeUndefined()
    expect(unclaimed('crown',received)).toBe('crown')
    expect(collection('내 소품',received)).toEqual([...travel,'cherry','clover','pudding'])
    expect(currentOutfit(received)).toEqual(currentOutfit(room))
})

it('checks milk days and distinct restaurants independently of shared XP',()=>{
    expect(collection('무료 보상',room)).toEqual(['cherry','clover','sticker','tiara','whiskers','rice'])
    expect(unlockLabel('rice',room,true)).toContain('서로 다른 음식점 방문 1/2곳')
    expect(unlockLabel('whiskers',room,true)).toContain('2/3일')
    expect(unlockLabel('rice',{...room,xp:400})).toBeTruthy()
    expect(unlockLabel('whiskers',{...room,xp:400})).toBeTruthy()
    expect(collection('내 소품',{...room,milkDays:3})).toEqual([...travel,'cherry','clover','whiskers'])
    expect(collection('내 소품',{...room,visitsForRice:2})).toEqual([...travel,'cherry','clover','rice'])
})

it('only invalidates an outfit preview on clothing edits',()=>{
    const before=currentOutfit(room)
    expect(before.revision).toBe(3)
    expect(currentOutfit({...room,revision:12,xp:300})).toEqual(before)
    expect(currentOutfit({...room,revision:13,outfitVersion:4,reaction:'spin'}).revision).toBe(4)
})
