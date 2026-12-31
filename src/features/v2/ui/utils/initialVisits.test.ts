import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Place, Result } from '../../types'
import { sessionLookup } from './sessionLookup'

const row = (id:string,version=1):Place => ({
    id,version,kind:'visited',name:'기록',address:'',date:null,live:'loading',category:'restaurant',
    region:'서울',mine:true,partner:false,myRated:false,partnerRated:false,thumbnail:null,
})
const found = (id:string,version=1) => ({...row(id,version),name:'기록',live:'found' as const})
const snapshot = (items:Place[]):Result => ({ok:true,items,total:items.length,hasMore:false})
const feed = (...frames:Result[]) => new Response(
    [...frames,{ok:true}].map(frame=>JSON.stringify(frame)+'\n').join(''),
    {headers:{'content-type':'application/x-ndjson'}})
const state = {ok:true,status:'active',self:{id:'user'},coupleId:'pair'}
const fetcher = vi.fn()
const body = (index:number) => JSON.parse(fetcher.mock.calls[index][1].body)
beforeEach(()=>{
    vi.useFakeTimers()
    vi.stubGlobal('document',{hidden:false})
    vi.stubGlobal('fetch',fetcher.mockReset())
})
afterEach(()=>{
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it('uses a copy once and ignores snapshot priority until a map requests IDs in a single bounded batch',async()=>{
    const rows = Array.from({length:24},(_,i)=>row(String(i)))
    const original = snapshot(rows)
    const take = vi.fn().mockResolvedValue({snapshot:original,priority:['23','23','gone']})
    const lookup = sessionLookup(vi.fn().mockResolvedValue(state),take)
    await lookup.run('state')
    const signal = new AbortController().signal
    const stream = lookup.list('visited',signal)
    const first = await stream.next()
    if (first.done) throw Error('no list')
    expect(first.value.items?.[0]).not.toBe(rows[0])
    expect(Object.getOwnPropertySymbols(original)).toHaveLength(0)
    expect(fetcher).not.toHaveBeenCalled()
    fetcher.mockResolvedValueOnce(feed(snapshot([found('23')]))).mockResolvedValueOnce(feed(snapshot([])))
    const patch = stream.next()
    await vi.advanceTimersByTimeAsync(500)
    expect(fetcher).not.toHaveBeenCalled()
    lookup.demand.pins(['23','23','gone',...rows.slice(0,22).map(p=>p.id)])
    await vi.advanceTimersByTimeAsync(79)
    expect(fetcher).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(body(0).ids).toEqual(['23',...rows.slice(0,19).map(p=>p.id)])
    expect((await patch).value).toMatchObject({items:[found('23')]})
    await stream.return(undefined)
    await lookup.list('visited',signal).next()
    expect(take).toHaveBeenCalledExactlyOnceWith('user','pair')
    expect(body(1).known).toEqual(['23'])
})

async function start() {
    const take = vi.fn().mockResolvedValue({snapshot:snapshot([row('a'),row('b')]),priority:['a','b']})
    const request = vi.fn().mockResolvedValue(state)
    const lookup = sessionLookup(request,take)
    await lookup.run('state')
    let finish!: (data:Response)=>void
    fetcher.mockReturnValueOnce(new Promise<Response>(resolve=>{finish=resolve}))
    const controller = new AbortController()
    const old = lookup.list('visited',controller.signal)
    await old.next()
    lookup.demand.pins(['a','b'])
    const patch = old.next()
    await vi.advanceTimersByTimeAsync(80)
    expect(body(0).ids).toEqual(['a','b'])
    return {patch,finish,lookup,request,controller}
}

it('rechecks the list without waiting for the first locations, sharing only matching versions',async()=>{
    const {patch,finish,lookup,controller} = await start()
    await lookup.run('state')
    controller.abort()
    fetcher.mockResolvedValueOnce(feed(snapshot([
        {...row('a'),live:undefined,myRated:true}, {...row('b',2),live:undefined},
    ]))).mockResolvedValueOnce(feed(snapshot([found('b',2)])))
    const refresh = lookup.list('visited',new AbortController().signal)
    const latest = await refresh.next()
    expect(body(1).known).toEqual(['a','b'])
    expect((latest.value as Result).items?.[0]).toMatchObject({myRated:true,live:'loading'})
    const next = refresh.next()
    await vi.advanceTimersByTimeAsync(100)
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(false)
    finish(feed(snapshot([found('a'),found('b'),found('extra')])))
    expect((await patch).done).toBe(true)
    expect((await next).value).toMatchObject({items:[found('a')]})
    const changed = refresh.next()
    await vi.advanceTimersByTimeAsync(80)
    expect(body(2).ids).toEqual(['b'])
    expect((await changed).value).toMatchObject({items:[found('b',2)]})
    expect((await refresh.next()).done).toBe(true)
})

it('finishes stale and missing rows without caching a newer version or repeating a lookup',async()=>{
    const {patch,finish,lookup} = await start()
    finish(feed(snapshot([found('a',2)])))
    expect((await patch).value).toMatchObject({items:['a','b'].map(id=>({...row(id),live:'missing'}))})
    expect(fetcher).toHaveBeenCalledTimes(1)
    fetcher.mockResolvedValueOnce(feed(snapshot([])))
    await lookup.list('visited',new AbortController().signal).next()
    expect(body(1).known).toEqual([])
})

it('aborts the first batch on a scope change and never seeds the other couple',async()=>{
    const {patch,finish,lookup,request} = await start()
    request.mockResolvedValueOnce({...state,coupleId:'other'})
    await lookup.run('state')
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true)
    finish(feed(snapshot([found('a')])))
    expect((await patch).done).toBe(true)
    fetcher.mockResolvedValueOnce(feed(snapshot([])))
    await lookup.list('visited',new AbortController().signal).next()
    expect(body(1)).toMatchObject({coupleId:'other',known:[]})
})

it('surfaces denial during warmup without retrying the provider',async()=>{
    const {patch,finish} = await start()
    finish(feed({ok:false,error:'locked'}))
    expect((await patch).value).toEqual({ok:false,error:'locked'})
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('cancels a detached first batch if no reader replaces it',async()=>{
    const {controller,patch,finish} = await start()
    controller.abort()
    await vi.advanceTimersByTimeAsync(1)
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true)
    finish(feed(snapshot([found('a')])))
    expect((await patch).done).toBe(true)
})

it('discards an in-flight document seed when the journal hides',async()=>{
    let finish!: (data:{snapshot:Result;priority:string[]})=>void
    const take = vi.fn().mockReturnValue(new Promise(resolve=>{finish=resolve}))
    const lookup = sessionLookup(vi.fn().mockResolvedValue(state),take)
    await lookup.run('state')
    const read = () => lookup.list('visited',new AbortController().signal).next()
    const old = read()
    lookup.clear()
    finish({snapshot:snapshot([row('a')]),priority:['a']})
    expect((await old).done).toBe(true)
    fetcher.mockResolvedValueOnce(feed(snapshot([])))
    expect((await read()).value).toMatchObject(snapshot([]))
    expect(take).toHaveBeenCalledTimes(1)
})

it('falls back to the regular feed when the document promise fails',async()=>{
    const lookup = sessionLookup(vi.fn().mockResolvedValue(state),vi.fn().mockRejectedValue(Error()))
    await lookup.run('state')
    fetcher.mockResolvedValueOnce(feed(snapshot([])))
    expect((await lookup.list('visited',new AbortController().signal).next()).value).toMatchObject(snapshot([]))
})

it.each([true,false])('sends one home batch and reuses it after switching tabs (seed: %s)',async seeded=>{
    const rows=Array.from({length:200},(_,i)=>row(String(i)))
    const take=seeded ? vi.fn().mockResolvedValue({snapshot:snapshot(rows)}) : undefined
    if(!seeded) fetcher.mockResolvedValueOnce(feed(snapshot(rows)))
    const lookup=sessionLookup(vi.fn().mockResolvedValue(state),take)
    await lookup.run('state')
    const stop=new AbortController()
    const stream=lookup.list('visited',stop.signal)
    await stream.next()
    const ids=['0','1','2','3','4']
    fetcher.mockResolvedValueOnce(feed(snapshot(ids.map(id=>found(id)))))
    const pending=stream.next()
    const cancel=lookup.demand.pins(ids,true)
    cancel()
    const leave=lookup.demand.pins(ids,true)
    await vi.advanceTimersByTimeAsync(100)
    expect((await pending).value).toMatchObject({items:ids.map(id=>({id}))})
    const call=seeded?0:1
    expect(body(call).ids).toEqual(ids)
    expect(fetcher.mock.calls[call][1].headers['X-Duribun-Map']).toBe('home')
    leave()
    const waiting=stream.next()
    lookup.demand.pins(ids)()
    lookup.demand.pins(ids,true)
    await vi.advanceTimersByTimeAsync(500)
    expect(fetcher).toHaveBeenCalledTimes(call+1)
    stop.abort()
    await waiting
})
