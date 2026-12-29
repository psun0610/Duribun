import { afterEach, expect, it, vi } from 'vitest'
import type { Place, Result } from '../../types'
import { sessionLookup } from './sessionLookup'
import { mergeLocations, placeFeed } from './placeFeed'

const entry:Place = {
    id:'test',name:'처음',address:'주소',category:'restaurant',kind:'visited',region:'서울',
    version:1,live:'loading',date:null,mine:false,partner:false,myRated:true,partnerRated:false,
    thumbnail:null,average:null,
}
const update:Place = {...entry,live:'found',name:'반가워',latitude:37,longitude:127}
const first = {ok:true,items:[entry],total:1}
const patch = {ok:true,items:[update]}
const response = (...lines:Result[]) => {
    const raw = new TextEncoder().encode(lines.map(line=>JSON.stringify(line)+'\n').join(''))
    const body = new ReadableStream({
        start(controller) {
            // Exercise both a split UTF-8 character and multiple lines per read.
            const cut = raw.findIndex(b=>b>127)+1
            controller.enqueue(raw.slice(0,cut))
            controller.enqueue(raw.slice(cut))
            controller.close()
        },
    })
    return new Response(body,{headers:{'content-type':'application/x-ndjson'}})
}
afterEach(()=>{
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it.each(['priority','target','warmup'])('joins only an in-flight %s location while loading an authorized detail',async mode=>{
    vi.useFakeTimers()
    vi.stubGlobal('document',{hidden:false})
    let release!: (value:Response)=>void
    const blocked = new Promise<Response>(resolve=>{ release=resolve })
    const fetcher = vi.fn()
    if (mode==='priority') fetcher.mockResolvedValueOnce(response({...first,lookupIds:[entry.id]},patch,{ok:true}))
    if (mode==='target') fetcher.mockResolvedValueOnce(response(first,{ok:true}))
    fetcher.mockReturnValueOnce(blocked)
    vi.stubGlobal('fetch',fetcher)
    const request = vi.fn().mockResolvedValueOnce({ok:true,status:'active',coupleId:'a',self:{id:'b'}})
        .mockResolvedValueOnce({ok:true,place:{...entry,live:undefined,thumbnail:'new',myRating:4}})
    const seed = async()=>({snapshot:first,priority:[entry.id]})
    const lookup=sessionLookup(request,mode==='warmup'?seed:undefined)
    await lookup.run('state')
    const stream=lookup.list('visited',new AbortController().signal)
    await stream.next()
    const close=lookup.demand.pins([entry.id])
    const pending=mode==='priority'?undefined:stream.next()
    await vi.advanceTimersByTimeAsync(100)
    const detail=lookup.run('detail',{id:entry.id,location:true})
    expect(request).toHaveBeenLastCalledWith('detail',{id:entry.id,location:true},[entry.id])
    release(response(patch,{ok:true}))
    await (pending ?? stream.next())
    expect((await detail).place).toMatchObject({name:entry.name,latitude:37,thumbnail:'new',myRating:4})
    expect(request).toHaveBeenCalledTimes(2)
    close()
    await stream.return(undefined)
})

it.each(['version','abort','missing','timeout','hide','denied'])('handles %s while joining a pending location',async mode=>{
    vi.useFakeTimers()
    const patchItem = mode==='missing'?{...update,live:'missing' as const}:update
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(response({...first,lookupIds:[entry.id]},
        {ok:true,items:[patchItem]},{ok:true})))
    const request = vi.fn().mockResolvedValueOnce({ok:true,status:'active',coupleId:'a',self:{id:'b'}})
        .mockResolvedValueOnce(mode==='denied'?{ok:false,error:'locked'}:
            {ok:true,place:{...entry,live:undefined,version:mode==='version'?2:1}})
        .mockResolvedValueOnce({ok:true,place:{...update,name:'fresh'}})
    const lookup=sessionLookup(request)
    await lookup.run('state')
    const ctl=new AbortController()
    const stream=lookup.list('visited',ctl.signal)
    await stream.next()
    const detail=lookup.run('detail',{id:entry.id,location:true})
    if (mode==='abort') ctl.abort()
    else if (mode==='hide') lookup.clear()
    else if (mode==='timeout') await vi.advanceTimersByTimeAsync(300)
    else await stream.next()
    if (mode==='hide' || mode==='denied') {
        expect((await detail).ok).toBe(false)
        expect(request).toHaveBeenCalledTimes(2)
    } else {
        expect((await detail).place?.name).toBe('fresh')
        expect(request).toHaveBeenLastCalledWith('detail',{id:entry.id,location:true},[])
    }
    await stream.return(undefined)
})

it('uses changedIds only on a live baseline, falls back on a gap and never retries a denied read',async()=>{
    const changed = {ok:true,items:[{...entry,myRated:false,live:undefined}],total:1,order:[entry.id],versions:[1],
        counts:{visited:1,candidate:0,legacy:0},regions:['서울'],hasMore:false}
    const fetcher = vi.fn()
    for (const result of [first,changed,{...changed,items:[]},first,{ok:false,error:'locked'},first]) {
        fetcher.mockResolvedValueOnce(response(result,{ok:true}))
    }
    vi.stubGlobal('fetch',fetcher)
    const lookup = sessionLookup(vi.fn().mockResolvedValue({ok:true,status:'active',coupleId:'a',self:{id:'b'}}))
    await lookup.run('state')
    const read = async (base?:Result) => {
        const stream = lookup.list('visited',new AbortController().signal,base && {base,ids:[entry.id]})
        const item = await stream.next()
        await stream.return(undefined)
        if (item.done) throw Error('missing result')
        return item.value
    }
    const base = await read()
    const next = await read(mergeLocations(base,[update]))
    expect(next.items?.[0].myRated).toBe(false)
    const restored = await read(next)
    expect(restored.items?.[0].myRated).toBe(true)
    expect(await read(restored)).toEqual({ok:false,error:'locked'})
    lookup.clear()
    await read(restored)
    expect(fetcher.mock.calls.map(([,options])=>JSON.parse(options.body).changedIds))
        .toEqual([undefined,['test'],['test'],undefined,['test'],undefined])
})

it('reloads the entire authorized list if only B arrives after a missed review or photo removal on A',async()=>{
    const a = {...entry,id:'a',partnerRated:true,partnerRating:4,thumbnail:'previous-photo'}
    const b = {...entry,id:'b'}
    const updatedB = {...b,version:3}
    const hiddenA = {...entry,id:'a',version:2}
    const fetcher = vi.fn()
        .mockResolvedValueOnce(response({ok:true,items:[a,b],total:2},{ok:true}))
        .mockResolvedValueOnce(response({ok:true,items:[updatedB],order:['b','a'],versions:[3,2],
            total:2,counts:{visited:2,candidate:0,legacy:0},regions:['서울'],hasMore:false},{ok:true}))
        .mockResolvedValueOnce(response({ok:true,items:[updatedB,hiddenA],total:2},{ok:true}))
    vi.stubGlobal('fetch',fetcher)
    const lookup = sessionLookup(vi.fn().mockResolvedValue({ok:true,status:'active',coupleId:'pair',self:{id:'u'}}))
    await lookup.run('state')
    const signal = new AbortController().signal
    const firstRead = lookup.list('visited',signal)
    const initial = await firstRead.next()
    await firstRead.return(undefined)
    if (initial.done) throw Error('missing baseline')
    const onGap = vi.fn()
    const feed = lookup.list('visited',signal,{base:initial.value,ids:['b'],onGap})
    const recovered = await feed.next()
    await feed.return(undefined)
    if (recovered.done) throw Error('missing recovery')
    expect(recovered.value.items).toEqual([updatedB,hiddenA])
    expect(onGap).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls.map(([,options])=>JSON.parse(options.body).changedIds))
        .toEqual([undefined,['b'],undefined])
})

it('reads a split snapshot immediately, then updates only matching location fields',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response(first,patch,{ok:true})))
    const stream = placeFeed('visited','a','b',[],new AbortController().signal)
    expect((await stream.next()).value).toEqual(first)
    expect((await stream.next()).value).toEqual(patch)
    expect((await stream.next()).done).toBe(true)
    expect(mergeLocations(first,[{...update,partnerRated:true,thumbnail:'private',category:'cafe'}])
        .items).toEqual([{...update,name:entry.name}])
    expect(mergeLocations(first,[{...update,version:2}])).toEqual(first)
})

it('detects interrupted delivery and distinguishes access denial',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(response(first))
        .mockResolvedValueOnce(response({ok:false,error:'locked'})))
    const read = ()=>placeFeed('visited','a','b',[],new AbortController().signal)
    const stream = read()
    await stream.next()
    await expect(stream.next()).rejects.toThrow('Interrupted')
    expect((await read().next()).value).toEqual({ok:false,error:'locked'})
})

it('keeps pending locations out of the detail cache and drops late patches after hiding',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response(first,patch,{ok:true})))
    const request=vi.fn().mockResolvedValueOnce({ok:true,status:'active',coupleId:'a',self:{id:'b'}})
        .mockResolvedValue({ok:true})
    const lookup=sessionLookup(request)
    await lookup.run('state')
    const stream=lookup.list('visited',new AbortController().signal)
    await stream.next()
    await lookup.run('detail')
    expect(request).toHaveBeenLastCalledWith('detail',undefined,[])
    lookup.clear()
    expect((await stream.next()).done).toBe(true)
    await lookup.run('detail')
    expect(request).toHaveBeenLastCalledWith('detail',undefined,[])
})

it('reuses a streamed location for the same session only and keeps the newly published rubric',async()=>{
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response(first,patch,{ok:true})))
    const request=vi.fn().mockResolvedValueOnce({ok:true,status:'active',coupleId:'a',self:{id:'b'}})
        .mockResolvedValueOnce({ok:true,place:{...entry,live:undefined,category:'cafe'}})
    const lookup=sessionLookup(request)
    await lookup.run('state')
    const feed=lookup.list('visited',new AbortController().signal)
    await feed.next()
    await feed.next()
    await feed.next()
    expect((await lookup.run('detail')).place).toMatchObject({name:entry.name,category:'cafe'})
    expect(request).toHaveBeenLastCalledWith('detail',undefined,[entry.id])
})

it('does not request hidden places until needed, then reuses their display fields across tabs',async()=>{
    vi.useFakeTimers()
    vi.stubGlobal('document',{hidden:false})
    const fetcher = vi.fn().mockResolvedValueOnce(response(first,{ok:true}))
        .mockResolvedValueOnce(response(patch,{ok:true}))
        .mockResolvedValueOnce(response({ok:true,items:[{...entry,live:undefined}]},{ok:true}))
    vi.stubGlobal('fetch',fetcher)
    const request = vi.fn().mockResolvedValueOnce({ok:true,status:'active',coupleId:'a',self:{id:'b'}})
        .mockResolvedValueOnce({ok:false,error:'unavailable'})
        .mockResolvedValue({ok:true,place:{...entry,live:undefined}})
    const lookup = sessionLookup(request)
    await lookup.run('state')
    const read = ()=>lookup.list('visited',new AbortController().signal)
    const stream=read()
    await stream.next()
    const next = stream.next()
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const close = lookup.demand.pins([entry.id])
    await vi.advanceTimersByTimeAsync(100)
    expect((await next).value).toMatchObject({items:[{...update,name:entry.name}]})
    expect(JSON.parse(fetcher.mock.calls[1][1].body).ids).toEqual(['test'])
    close()
    expect((await stream.next()).done).toBe(true)
    await vi.advanceTimersByTimeAsync(240000)
    await lookup.run('state')
    expect((await lookup.run('detail')).place?.name).toBe(entry.name)
    const refresh=read()
    expect((await refresh.next()).value).toMatchObject({items:[{name:entry.name,latitude:37}]})
    expect(JSON.parse(fetcher.mock.calls[2][1].body).known).toEqual(['test'])
    expect((await refresh.next()).done).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(3)
})
