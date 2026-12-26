import { expect,it } from 'vitest'
import { consentChanged, photoConsents, setVisibility, visibilityLabel } from './photoVisibility.utils'

it('blocks a stale draft after another device revoked consent without changing the review',()=>{
    const photo = {id:'p',mine:true,path:'test',shareIncluded:true,category:'private' as const}
    expect(consentChanged([photo],[{...photo,shareIncluded:false}])).toBe(true)
    expect(consentChanged([photo],[{...photo,id:'new'},photo])).toBe(false)
    expect(consentChanged([photo],[])).toBe(false)
})

it('never infers sharing from a category, deleted id or partner photo',()=>{
    const legacy = {id:'legacy',path:'photo',mine:true,category:'place' as const}
    const photos = [legacy,{...legacy,id:'shared',shareIncluded:true},{...legacy,id:'other',mine:false}]
    expect(photoConsents(photos)).toEqual({legacy:false,shared:true})
    expect(photoConsents(photos,{shared:false,deleted:true,other:true})).toEqual({legacy:false,shared:false})
    expect(photoConsents(photos.reverse(),{legacy:true})).toEqual({legacy:true,shared:true})
})

const drafts = ['a','b','c'].map(id=>({id,src:id,included:false}))
it('changes only the chosen photo, leaving the source safe for cancellation',()=>{
    const edited=setVisibility(drafts,'b',true)
    expect(edited.map(item=>item.included)).toEqual([false,true,false])
    expect(drafts.every(item=>!item.included)).toBe(true)
    expect(setVisibility(edited,'b',false)).toEqual(drafts)
})
it('does not transfer permission when excluding a photo or changing order',()=>{
    const edited=setVisibility(drafts,'b',true)
    expect(edited.filter(item=>item.id!=='b').every(item=>!item.included)).toBe(true)
    expect(setVisibility([edited[2],edited[1]],'a',true)).toEqual([edited[2],edited[1]])
    expect(visibilityLabel(false)).toBe('둘만 보기')
    expect(visibilityLabel(true)).toBe('공유에 포함')
})
