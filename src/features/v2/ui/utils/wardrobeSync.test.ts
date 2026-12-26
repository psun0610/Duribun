import { afterEach, expect, it, vi } from 'vitest'
import type { Result } from '../../types'
import { keepNewerGrowth, readWardrobe, reconcileGrowth, watchWardrobe } from './wardrobeSync'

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

it('recovers a silent gap without overlapping checks or running in the background',async()=>{
    vi.useFakeTimers()
    const doc=Object.assign(new EventTarget(),{hidden:false})
    vi.stubGlobal('document',doc)
    const check=vi.fn(()=>new Promise<void>(resolve=>setTimeout(resolve,5000)))
    const close=watchWardrobe(check)
    await vi.advanceTimersByTimeAsync(20000)
    expect(check).toHaveBeenCalledOnce()
    doc.hidden=true
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(90000)
    expect(check).toHaveBeenCalledOnce()
    doc.hidden=false
    doc.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(44000)
    expect(check).toHaveBeenCalledTimes(2)
    close()
    await vi.advanceTimersByTimeAsync(60000)
    expect(check).toHaveBeenCalledTimes(2)
})
