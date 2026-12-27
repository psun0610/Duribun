import { afterEach, expect, it, vi } from 'vitest'
import { wardrobeDelivery } from './wardrobeDelivery'

afterEach(()=>vi.useRealTimers())

function setup(){
    vi.useFakeTimers()
    const send=vi.fn(async()=>{})
    const load=vi.fn(async()=>{})
    const flow=wardrobeDelivery({send,load})
    flow.rendered(3)
    return {send,load,flow}
}

it('never checks idle data and confirms only committed UI revisions',async()=>{
    const {send,load,flow}=setup()
    await vi.advanceTimersByTimeAsync(120000)
    expect(load).not.toHaveBeenCalled()
    flow.signal('state',4)
    flow.signal('state',4)
    await vi.advanceTimersByTimeAsync(20)
    expect(load).toHaveBeenCalledOnce()
    expect(send).not.toHaveBeenCalled()
    flow.rendered(4)
    expect(send).toHaveBeenCalledWith('ack',4)
    flow.signal('state',4)
    expect(send).toHaveBeenCalledTimes(2)
    expect(load).toHaveBeenCalledOnce()
})

it('replays only a lost notification and stops when the peer acknowledges it',async()=>{
    const {send,load,flow}=setup()
    flow.begin(4)
    flow.signal('state',4)
    flow.finish(4,true)
    flow.rendered(4)
    flow.signal('applied',3)
    await vi.advanceTimersByTimeAsync(3000)
    expect(send).toHaveBeenCalledWith('retry',4)
    expect(load).not.toHaveBeenCalled()
    flow.signal('applied',4)
    await vi.runAllTimersAsync()
    expect(send).toHaveBeenCalledOnce()
})

it('handles an early confirmation and caps retransmissions for an absent partner',async()=>{
    const {send,flow}=setup()
    flow.begin(4)
    flow.signal('applied',4)
    flow.finish(4,true)
    await vi.runAllTimersAsync()
    expect(send).not.toHaveBeenCalled()
    flow.begin(5)
    flow.finish(5,true)
    await vi.runAllTimersAsync()
    expect(send.mock.calls).toEqual(Array(3).fill(['retry',5]))
})

it('uses the server revision if a partner fed the pet while an outfit was being saved',async()=>{
    const {send,flow}=setup()
    flow.begin(4)
    flow.finish(4,true,5)
    await vi.advanceTimersByTimeAsync(3000)
    expect(send.mock.calls).toEqual([['retry',5]])
    flow.stop()
})

it('recovers a concurrent winner after a failed write and cancels on teardown',async()=>{
    const {send,load,flow}=setup()
    flow.begin(4)
    flow.signal('state',4)
    flow.finish(4,false)
    await vi.advanceTimersByTimeAsync(650)
    expect(load).toHaveBeenCalledTimes(2)
    flow.rendered(4)
    expect(send).toHaveBeenCalledWith('ack',4)
    flow.begin(5)
    flow.finish(5,true)
    flow.stop()
    await vi.runAllTimersAsync()
    expect(send).toHaveBeenCalledOnce()
})
