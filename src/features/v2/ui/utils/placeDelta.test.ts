import { expect, it } from 'vitest'
import type { Place, Result } from '../../types'
import { localChange, mergeDelta, nextDelta } from './placeDelta'
import { invalidate } from './watchJournal'

const empty = {visited:0,candidate:0,all:0,details:new Map<string,number>()}
const row = (id:string) => ({id,kind:'visited',version:1} as Place)
const a = {...row('a'),partnerRating:5,thumbnail:'old'}
const b = row('b')
const base = {ok:true,items:[a,b]}
const delta = {ids:['a','c'],base}
const fresh: Result = {ok:true,items:[row('c'),row('a')],order:['c','b','a'],total:3,
    versions:[1,1,1],
    counts:{visited:3,candidate:0,legacy:0},regions:['서울'],hasMore:false}

it('applies authorized rows in DB order, removing fields that disappeared even at the same version',()=>{
    const next = mergeDelta('visited',delta,fresh)
    expect(next?.items).toEqual([row('c'),b,row('a')])
    expect(next?.items?.[1]).toBe(b)
    expect(next?.regions).toEqual(fresh.regions)
    expect(mergeDelta('visited',delta,{...fresh,items:[],order:['b'],versions:[1],total:1,
        counts:{...fresh.counts!,visited:1}})?.items).toEqual([b])
})

it('requires a full read on unexpected rows, missing changed items, invalid metadata or wrong scope',()=>{
    for (const error of [{items:[row('c')]},{order:['b','b','c']},{order:['d','a','c']},
        {versions:undefined},{versions:[1,1]},{versions:[1,1,1,1]},{versions:[2,1,1]},
        {versions:[1,2,1]},{versions:[1,NaN,1]},{versions:[1,1,2]},
        {total:2},{items:[a,b,row('c')]},{hasMore:true},{ok:false},{counts:undefined}]) {
        expect(mergeDelta('visited',delta,{...fresh,...error})).toBeUndefined()
    }
    expect(mergeDelta('candidate',delta,fresh)).toBeUndefined()
})

it('separates batched ids by kind and only accepts the next event on the same snapshot',()=>{
    const next = invalidate(empty,[{kind:'picks',id:'x'},{kind:'reviews',id:'b'},
        {kind:'places',id:'a'},{kind:'reviews',id:'a'}],5)
    expect(next.patches?.candidate?.ids).toEqual(['x','a'])
    const change = next.patches?.visited
    const initial = {result:base,revision:1,version:0}
    expect(nextDelta(initial,change,1,5)).toEqual({base,ids:['b','a']})
    expect(nextDelta(initial,change,2,5)).toBeUndefined()
    expect(nextDelta(initial,change,1,6)).toBeUndefined()
    const gap = invalidate(next,[{kind:'reviews',id:'a'}],6)
    expect(nextDelta(initial,gap.patches?.visited,1,6)).toBeUndefined()
    expect(invalidate(gap,[{kind:'places'}]).patches).toBeUndefined()
    expect(invalidate(empty,Array.from({length:21},(_,id)=>({kind:'reviews',id:String(id)}))).patches).toBeUndefined()
})

it('limits local updates to confirmed place writes',()=>{
    expect(localChange('review',{ok:true},{id:'a'})).toEqual({kind:'reviews',id:'a'})
    expect(localChange('interest',{ok:true},{id:'x'})).toEqual({kind:'picks',id:'x'})
    expect(localChange('register',{ok:true,id:'b'},{})).toEqual({kind:'places',id:'b'})
    expect(localChange('register',{ok:true},{})).toBeUndefined()
    expect(localChange('deletePhoto',{ok:true,id:'photo'},{id:'x'})).toBeUndefined()
    expect(localChange('review',{ok:false},{id:'x'})).toBeUndefined()
    expect(localChange('disconnect',{ok:true},{id:'x'})).toBeUndefined()
})
