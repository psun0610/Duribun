import { afterEach, expect, it, vi } from 'vitest'
import { readSnapshot } from './snapshot'

afterEach(()=>vi.useRealTimers())

it('recovers from a single lost state read without another broadcast',async()=>{
    vi.useFakeTimers()
    const read=vi.fn().mockRejectedValueOnce(new TypeError()).mockResolvedValue({ok:true})
    const result=readSnapshot(read,()=>true)
    await vi.advanceTimersByTimeAsync(500)
    expect(await result).toEqual({ok:true})
    expect(read).toHaveBeenCalledTimes(2)
})

it('bounds retries and does not repeat an authorization failure',async()=>{
    vi.useFakeTimers()
    const read=vi.fn().mockResolvedValue({ok:false,error:'unavailable'})
    const result=readSnapshot(read,()=>true)
    await vi.runAllTimersAsync()
    expect((await result)?.error).toBe('unavailable')
    expect(read).toHaveBeenCalledTimes(4)
    read.mockResolvedValue({ok:false,error:'unauthorized'})
    expect((await readSnapshot(read,()=>true))?.error).toBe('unauthorized')
    expect(read).toHaveBeenCalledTimes(5)
})

it('drops superseded reads and cancels stale retry attempts',async()=>{
    vi.useFakeTimers()
    let generation=0
    const stale=vi.fn().mockResolvedValue({ok:false,error:'unavailable'})
    const first=readSnapshot(stale,()=>generation===0)
    await vi.advanceTimersByTimeAsync(50)
    generation++
    const second=readSnapshot(async()=>({ok:true}),()=>generation===1)
    await vi.runAllTimersAsync()
    expect(await first).toBeUndefined()
    expect(stale).toHaveBeenCalledOnce()
    expect(await second).toEqual({ok:true})
})
