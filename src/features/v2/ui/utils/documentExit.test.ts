import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { documentExit, watchDocumentExit } from './documentExit'
import { firstState } from './firstState'
import { placeFeed } from './placeFeed'
import { readWardrobe } from './wardrobeSync'

let stop:()=>void
const fire = (type:string, persisted=false) => window.dispatchEvent(Object.assign(new Event(type),{persisted}))
beforeEach(()=>{
    vi.useFakeTimers()
    vi.stubGlobal('window',new EventTarget())
    vi.stubGlobal('fetch',vi.fn())
    stop=watchDocumentExit()
})
afterEach(()=>{
    stop()
    vi.unstubAllGlobals()
    vi.useRealTimers()
})

it('prevents new reads during provisional navigation without cancelling writes or the navigation',async()=>{
    const request=vi.fn().mockResolvedValue({ok:true})
    const client=firstState(request)
    expect(fire('beforeunload')).toBe(true)
    const state=client.run('state')
    const feed=placeFeed('visited','u','c',[],new AbortController().signal).next()
    const wardrobe=readWardrobe()
    await client.run('review')
    expect(request).toHaveBeenCalledTimes(1)
    expect(request.mock.calls[0][0]).toBe('review')
    fire('pagehide')
    expect(await state).toMatchObject({error:'unavailable'})
    expect((await feed).done).toBe(true)
    expect(await wardrobe).toBeUndefined()
    expect(fetch).not.toHaveBeenCalled()
    expect(request).toHaveBeenCalledTimes(1)
})

it('resumes a stopped navigation once, without changing normal reads',async()=>{
    const request=vi.fn().mockResolvedValue({ok:true})
    const client=firstState(request)
    fire('beforeunload')
    const result=client.run('detail')
    fire('beforeunload')
    expect(request).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(5000)
    expect(await result).toEqual({ok:true})
    expect(request).toHaveBeenCalledTimes(1)
    expect(documentExit()).toBeUndefined()
})

it('restores a cached document without replaying stale session reads',async()=>{
    const request=vi.fn().mockResolvedValue({ok:true})
    const client=firstState(request)
    fire('beforeunload')
    const old=client.run('detail')
    client.discard()
    fire('pagehide',true)
    await vi.advanceTimersByTimeAsync(6000)
    expect(documentExit()).toBeDefined()
    fire('pageshow',true)
    expect(await old).toMatchObject({error:'unavailable'})
    expect(request).not.toHaveBeenCalled()
    expect(await client.run('state')).toEqual({ok:true})
})

it('releases waiting work on unmount and detaches handlers',async()=>{
    fire('beforeunload')
    const wait=documentExit()
    stop()
    expect(await wait).toBe(false)
    fire('beforeunload')
    expect(documentExit()).toBeUndefined()
})
