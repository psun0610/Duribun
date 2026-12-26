import { afterEach, expect, it, vi } from 'vitest'
import { invalidate, watchJournal } from './watchJournal'
import type { JournalEvent } from './journalBroadcast'

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

it('routes a review to visited and its own detail, a pick to candidates and a visit to both',()=>{
    const empty = {visited:0,candidate:0,all:0,details:new Map<string,number>()}
    const first = invalidate(empty,[{kind:'reviews',id:'a'}])
    expect(first.candidate).toBe(0)
    expect(first.visited).toBe(1)
    expect(first.details.get('a')).toBe(1)
    const second = invalidate(first,[{kind:'picks',id:'b'}])
    expect(second.visited).toBe(1)
    expect(second.candidate).toBe(2)
    expect(second.details.get('a')).toBe(1)
    expect(invalidate(second,[{kind:'places'}])).toEqual({visited:3,candidate:3,all:3,details:new Map()})
})

it('does no idle polling, catches up on reconnect and polls only during an outage',async()=>{
    vi.useFakeTimers()
    vi.stubGlobal('document',Object.assign(new EventTarget(),{hidden:false}))
    vi.stubGlobal('window',new EventTarget())
    const refresh=vi.fn(async()=>{})
    const change=vi.fn()
    const remove=vi.fn()
    let status!:(connected:boolean)=>void
    let send!:(event:JournalEvent)=>void
    const stop=watchJournal((_,event,connected)=>{status=connected;send=event;return remove},'pair',refresh,change)
    status(true)
    await vi.advanceTimersByTimeAsync(120000)
    expect(refresh).toHaveBeenCalledTimes(1)
    send({kind:'reviews',id:'a'})
    send({kind:'reviews',id:'a'})
    await vi.advanceTimersByTimeAsync(150)
    expect(change).toHaveBeenCalledOnce()
    status(false)
    await vi.advanceTimersByTimeAsync(30000)
    expect(refresh).toHaveBeenCalledTimes(2)
    status(true)
    await vi.advanceTimersByTimeAsync(90000)
    expect(refresh).toHaveBeenCalledTimes(3)
    send({kind:'state'})
    expect(refresh).toHaveBeenCalledTimes(4)
    stop()
    expect(remove).toHaveBeenCalledOnce()
    send({kind:'state'})
    expect(refresh).toHaveBeenCalledTimes(4)
})
