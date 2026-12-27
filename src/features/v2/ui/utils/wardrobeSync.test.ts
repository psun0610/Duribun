import { afterEach, expect, it, vi } from 'vitest'
import type { Result } from '../../types'
import { keepNewerGrowth, readWardrobe, reconcileGrowth } from './wardrobeSync'

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()})

it('only accepts a newer growth revision from the same user and couple',()=>{
    const before={status:'active',coupleId:'pair',self:{id:'me'},growth:{revision:4}} as Result
    const next={coupleId:'pair',userId:'me',growth:{revision:5,reaction:'spin'} as NonNullable<Result['growth']>}
    expect(reconcileGrowth(before,next)?.growth).toBe(next.growth)
    const latest={...before,growth:next.growth}
    expect(keepNewerGrowth(latest,before).growth).toBe(next.growth)
    expect(keepNewerGrowth(latest,{...before,coupleId:'other'}).growth).toBe(before.growth)
    expect(reconcileGrowth(latest,next)).toBe(latest)
    expect(reconcileGrowth(before,{...next,coupleId:'other'})).toBe(before)
    expect(reconcileGrowth(before,{...next,userId:'other'})).toBe(before)
    expect(reconcileGrowth({...before,status:'locked'},next)?.growth).toBe(before.growth)
})

it('aborts a stalled read and distinguishes loss of access from a network error',async()=>{
    vi.useFakeTimers()
    const request=vi.fn().mockImplementationOnce((_:string,{signal}:{signal:AbortSignal})=>
        new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(new Error('timeout')))))
        .mockResolvedValueOnce({status:403})
    vi.stubGlobal('fetch',request)
    const pending=readWardrobe()
    await vi.advanceTimersByTimeAsync(8000)
    expect(await pending).toBeUndefined()
    expect(await readWardrobe()).toBe('expired')
})

it('reopens daily slots across midnight even when the couple has made no writes',()=>{
    const previous={status:'active',coupleId:'pair',self:{id:'me'},growth:{revision:4,care:{date:20001}}} as Result
    const next={...previous,growth:{revision:4,care:{date:20002}}} as Result
    expect(keepNewerGrowth(previous,next)).toBe(next)
    expect(keepNewerGrowth(next,previous).growth).toBe(next.growth)
})
