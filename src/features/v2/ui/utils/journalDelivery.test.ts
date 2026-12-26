import { afterEach,expect,it,vi } from 'vitest'
import { journalCommit } from './journalCommit'
import { deliveryKey,journalDelivery } from './journalDelivery'
import { createHash } from 'node:crypto'

afterEach(()=>vi.useRealTimers())

it('derives the same public correlation value as the receipt trigger',async()=>{
    const uuid=crypto.randomUUID()
    expect(await deliveryKey(uuid)).toBe(createHash('sha256').update(uuid).digest('hex'))
})

it('requires renders from state and all affected mounted views, not older requests',()=>{
    const tracker=journalCommit()
    for(const view of ['candidate','visited','detail:1','detail:2']) tracker.mount(view)
    const review=vi.fn(),pick=vi.fn()
    tracker.expect({kind:'reviews',id:'1'},review)
    tracker.expect({kind:'picks',id:'2'},pick)
    tracker.rendered('state',2)
    tracker.rendered('visited',2)
    tracker.rendered('detail:1',0)
    expect(review).not.toHaveBeenCalled()
    tracker.rendered('detail:1',1)
    expect(review).toHaveBeenCalledOnce()
    tracker.rendered('candidate',1)
    tracker.rendered('detail:2',2)
    expect(pick).not.toHaveBeenCalled()
    tracker.rendered('candidate',2)
    expect(pick).toHaveBeenCalledOnce()
})

it('waits for both lists on a visit and releases the closed detail',()=>{
    const tracker=journalCommit()
    tracker.mount('visited')
    tracker.mount('candidate')
    const close=tracker.mount('detail:1')
    const done=vi.fn()
    tracker.expect({kind:'places',id:'1'},done)
    tracker.rendered('state',1)
    tracker.rendered('visited',1)
    close()
    expect(done).not.toHaveBeenCalled()
    tracker.rendered('candidate',1)
    expect(done).toHaveBeenCalledOnce()
})

it('recovers a dropped notification and a lost ack without applying twice',async()=>{
    vi.useFakeTimers()
    const apply=vi.fn()
    const receive=vi.fn(async()=>{
        if (receive.mock.calls.length>1) sender.signal('applied','key')
    })
    const peer=journalDelivery('pair',apply,receive)
    const send=vi.fn(async()=>{peer.signal('reviews','key','1')})
    const sender=journalDelivery('pair',vi.fn(),send)
    sender.begin('key')
    sender.finish('key',true)
    await vi.advanceTimersByTimeAsync(3000)
    expect(receive).not.toHaveBeenCalled()
    apply.mock.calls[0][1]()
    await vi.advanceTimersByTimeAsync(90000)
    expect(send).toHaveBeenCalledTimes(2)
    expect(receive).toHaveBeenCalledTimes(2)
    expect(apply).toHaveBeenCalledOnce()
})

it('bounds independent retries, ignores own echo and stops on disposal',async()=>{
    vi.useFakeTimers()
    const apply=vi.fn(),send=vi.fn(async()=>{})
    const channel=journalDelivery('pair',apply,send)
    await vi.advanceTimersByTimeAsync(120000)
    expect(send).not.toHaveBeenCalled()
    for(const key of ['a','b','c']){
        channel.begin(key)
        channel.signal('picks',key)
        if(key==='b') channel.signal('applied',key)
        channel.finish(key,key!=='c')
    }
    await vi.runAllTimersAsync()
    expect(send.mock.calls).toEqual(Array(3).fill(['retry','a']))
    expect(apply).not.toHaveBeenCalled()
    channel.finish('d',true)
    channel.stop()
    await vi.runAllTimersAsync()
    expect(send).toHaveBeenCalledTimes(3)
})
