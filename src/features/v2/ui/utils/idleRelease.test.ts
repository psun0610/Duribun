import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {idleRelease, releaseHint} from './idleRelease'

const request = vi.fn()
const reload = vi.fn()
const current = 'initial-build'
const next = 'updated-build'
let stop: (()=>void) | undefined
const reply = (release=next)=>new Response(release)
beforeEach(()=>{
    vi.useFakeTimers()
    vi.stubGlobal('window',Object.assign(new EventTarget(),{scrollY:0,setTimeout}))
    vi.stubGlobal('document',{hidden:false,activeElement:null,querySelector:vi.fn()})
    vi.stubGlobal('navigator',{onLine:true})
    vi.stubGlobal('Element',class {})
    const store=new Map()
    vi.stubGlobal('sessionStorage',{getItem:store.get.bind(store),setItem:store.set.bind(store),removeItem:store.delete.bind(store)})
    vi.stubGlobal('fetch',request.mockReset().mockImplementation(async()=>reply()))
    reload.mockClear()
    stop=idleRelease(current,reload)
})
afterEach(()=>{stop?.();vi.useRealTimers();vi.unstubAllGlobals()})
it('checks once after quiet time and does not poll or trust a release event',async()=>{
    request.mockResolvedValueOnce(reply(current))
    await vi.advanceTimersByTimeAsync(29999)
    expect(request).not.toHaveBeenCalled()
    window.dispatchEvent(new Event('wheel'))
    await vi.advanceTimersByTimeAsync(29999)
    expect(request).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(600000)
    expect(request).toHaveBeenCalledTimes(1)
    expect(reload).not.toHaveBeenCalled()
    window.dispatchEvent(new Event(releaseHint))
    await vi.advanceTimersByTimeAsync(10)
    expect(request).toHaveBeenCalledWith('/build.txt',expect.objectContaining({cache:'no-store',credentials:'omit'}))
    expect(reload).toHaveBeenCalledTimes(1)
    window.dispatchEvent(new Event(releaseHint))
    await vi.advanceTimersByTimeAsync(10)
    expect(reload).toHaveBeenCalledTimes(1)
})
it('defers while away from the top, behind a dialog, hidden or offline',async()=>{
    for(const fix of [{scrollY:80},{hidden:true},{dialog:true},{offline:true}]) {
        window.scrollY=fix.scrollY??0
        Object.assign(document,{hidden:!!fix.hidden,querySelector:()=>fix.dialog})
        Object.assign(navigator,{onLine:!fix.offline})
        window.dispatchEvent(new Event('visibilitychange'))
        await vi.advanceTimersByTimeAsync(35000)
    }
    expect(request).not.toHaveBeenCalled()
    Object.assign(navigator,{onLine:true})
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(30000)
    expect(reload).toHaveBeenCalledOnce()
})
it.each(['input','unmount'])('aborts an in-flight check on %s',async action=>{
    let finish!: (value:Response)=>void
    request.mockReturnValueOnce(new Promise(resolve=>{finish=resolve}))
    await vi.advanceTimersByTimeAsync(30000)
    if(action==='input') window.dispatchEvent(new Event('input'))
    else stop?.()
    finish(reply())
    await vi.advanceTimersByTimeAsync(10)
    expect(reload).not.toHaveBeenCalled()
})
it('fails closed on invalid builds, connection failure or storage denial',async()=>{
    request.mockResolvedValueOnce(reply('<html>offline</html>')).mockRejectedValueOnce(Error('offline'))
    await vi.advanceTimersByTimeAsync(31000)
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(31000)
    vi.stubGlobal('sessionStorage',null)
    window.dispatchEvent(new Event('focus'))
    await vi.advanceTimersByTimeAsync(31000)
    expect(reload).not.toHaveBeenCalled()
})
