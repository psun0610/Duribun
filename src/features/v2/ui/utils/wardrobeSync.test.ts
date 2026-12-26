import { afterEach, expect, it, vi } from 'vitest'
import type { Result } from '../../types'
import { reconcileGrowth, watchWardrobe } from './wardrobeSync'

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals()})

it('only accepts a newer growth revision from the same user and couple',()=>{
    const before={status:'active',coupleId:'pair',self:{id:'me'},growth:{revision:4}} as Result
    const next={...before,growth:{revision:5,reaction:'spin'}} as Result
    expect(reconcileGrowth(before,next)?.growth).toBe(next.growth)
    expect(reconcileGrowth(next,before)).toBe(next)
    expect(reconcileGrowth(before,before)).toBe(before)
    expect(reconcileGrowth(before,{...next,coupleId:'other'})).toBe(before)
    expect(reconcileGrowth(before,{...next,self:undefined})).toBe(before)
    expect(reconcileGrowth(before,{...next,status:'locked'})).toBe(before)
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
