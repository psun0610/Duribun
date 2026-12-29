import { afterEach, expect, it, vi } from 'vitest'

import type { Place, Result } from '../../types'
import { mapLookups, regionOf } from './map.utils'
import { mergeLocations } from './placeFeed'
import { latestRecord, matchesPlace, placeName, placeRegion } from './places.utils'
import { sessionLookup } from './sessionLookup'

const place = (id: number, region = '대구'): Place => ({
    id: String(id), userPlaceName: '우리 카페 ' + id, userRegionCode: region,
    name: '카카오맵 장소', address: '미상', region: '미상', providerId: String(id + 10),
    kind: 'visited', live: 'loading', version: 1, thumbnail: null, date: '2026-01-02',
    mine: true, partner: false, myRated: false, partnerRated: false,
    category: 'pending', categoryDeferred: true, autoCategory: true,
})
const active = { ok: true, status: 'active', self: {id: 'self'}, coupleId: 'pair' }
const response = (items: Place[]) => new Response(
    JSON.stringify({ ok: true, items }) + '\n{"ok":true}\n',
    { headers: { 'content-type': 'application/x-ndjson' } }
)

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

it('uses the typed name and area before, during and after an exact lookup', () => {
    const original = place(1, '부산')
    const patch: Place = {...original, live:'found', liveName:'지점명', name:'지점명', region:'서울',
        address:'서울특별시 마포구', category:'cafe', latitude:35.1, longitude:129.1}
    const merged = mergeLocations({ok:true,items:[original]},[patch],true).items![0]
    expect(merged.liveName).toBe('지점명')
    expect(merged.category).toBe('pending')
    for (const row of [original,merged,{...original,live:'missing' as const}]) {
        expect(placeName(row)).toBe('우리 카페 1')
        expect(placeRegion(row)).toBe('부산')
        expect(regionOf(row)).toBe('부산')
        expect(matchesPlace(row,'우리 카페')).toBe(true)
        expect(matchesPlace(row,'부산')).toBe(true)
        expect(matchesPlace(row,'마포구')).toBe(false)
    }
    expect(mergeLocations({ok:true,items:[original]},[patch]).items?.[0]).toMatchObject({...original,live:'found',latitude:35.1,longitude:129.1})
})

it('bounds the home and regional pin sets without looking through 200 rows on each page', () => {
    const rows = Array.from({length:200}, (_,i)=>place(i))
    const elsewhere = place(300,'부산')
    expect(mapLookups(rows,rows[0],true,'').ids).toEqual(['0','1','2'])
    expect(mapLookups(rows,undefined,false,'').ids).toEqual([])
    expect(mapLookups(rows,elsewhere,false,'대구').ids).toEqual([elsewhere.id])
    expect(mapLookups([...rows,elsewhere],undefined,false,'부산').ids).toEqual([elsewhere.id])
    const observed: string[] = []
    let limit: number | undefined
    for (let n = 0; n < 34; n++) {
        const page = mapLookups(rows,undefined,false,'대구',limit)
        observed.push(...page.ids)
        for (const id of page.ids) rows[Number(id)].live = 'found'
        const settled = mapLookups(rows,undefined,false,'대구',limit)
        expect(settled.ids).toEqual([])
        expect(settled.more).toBe(Math.min(6,200-observed.length))
        if (!settled.more) break
        limit = settled.next
    }
    expect(observed).toEqual(rows.map(row=>row.id))
})

it('does not walk every undated place when the most recent fallback failed', () => {
    const first = {...place(1), date:null, recordedAt:'2026-01-02T10:00:00Z'}
    const later = {...place(2), date:null, recordedAt:'2026-01-02T11:00:00Z'}
    expect(latestRecord([{...first,recordedAt:'2026-01-02T12:00:00+09:00'},later],[])).toBe(later)
    expect(latestRecord([first,later],[])).toBe(later)
    expect(latestRecord([first,{...later,live:'missing'}],[])).toBeUndefined()
})

it.each(['visited','candidate'] as const)('keeps %s scrolling and broad filters out of the pin queue', async kind => {
    vi.useFakeTimers()
    vi.stubGlobal('document',{hidden:false})
    const rows = Array.from({length:200}, (_,i)=>({...place(i),kind}))
    const target = rows[135]
    const fetcher = vi.fn().mockResolvedValueOnce(response(rows))
        .mockResolvedValueOnce(response([{...target,live:'found',liveName:'정확한 지점',latitude:35.8,longitude:128.6}]))
    vi.stubGlobal('fetch',fetcher)
    const request = vi.fn().mockResolvedValueOnce(active)
        .mockResolvedValueOnce({ok:true,place:{...target,live:undefined}})
    const lookup = sessionLookup(request)
    await lookup.run('state')
    const stop = new AbortController()
    const stream = lookup.list(kind,stop.signal)
    await stream.next()
    const cancel = lookup.demand.pins([target.id])
    cancel()
    const next = stream.next()
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const release = lookup.demand.pins([target.id])
    await vi.advanceTimersByTimeAsync(100)
    expect((await next).value).toMatchObject({items:[{id:target.id}]})
    expect(JSON.parse(fetcher.mock.calls[1][1].body).ids).toEqual([target.id])
    const detail = await lookup.run('detail',{id:target.id})
    expect(detail.place).toMatchObject({name:target.userPlaceName, liveName:'정확한 지점', latitude:35.8})
    expect(request).toHaveBeenLastCalledWith('detail',{id:target.id},[target.id])
    release()
    stop.abort()
    await stream.return(undefined)
})

it('does not reuse an old branch or deliver a delayed result to another account', async () => {
    const original: Place = {...place(1),live:'found',latitude:35.8,longitude:128.6}
    const moved = {...place(1,'부산'),providerId:'999',live:undefined}
    let finish!: (result: Result) => void
    const request = vi.fn().mockResolvedValueOnce(active)
        .mockResolvedValueOnce({ok:true,place:original})
        .mockResolvedValueOnce({ok:true,place:moved})
        .mockResolvedValueOnce({ok:true,place:{...moved,live:'missing'}})
        .mockReturnValueOnce(new Promise(resolve=>{finish=resolve}))
        .mockResolvedValueOnce({...active,self:{id:'other'}})
        .mockResolvedValueOnce({ok:true,place:moved})
    const lookup = sessionLookup(request)
    await lookup.run('state')
    await lookup.run('detail',{id:'1',location:true})
    const changed = await lookup.run('detail',{id:'1',location:true})
    expect(changed.place?.latitude).toBeUndefined()
    expect(changed.place?.region).toBe('부산')
    expect(request).toHaveBeenLastCalledWith('detail',{id:'1',location:true},[])
    const delayed = lookup.run('detail',{id:'1',location:true})
    await lookup.run('state')
    finish({ok:true,place:original})
    expect((await delayed).ok).toBe(false)
    await lookup.run('detail',{id:'1',location:true})
    expect(request).toHaveBeenLastCalledWith('detail',{id:'1',location:true},[])
})

it('keeps pre-registration labels and unknown areas independent of pin resolution',()=>{
    const old = {...place(4),userPlaceName:null,userRegionCode:null,name:'기존 기록',region:'미상'}
    const legacy = {...old,id:'5',region:'대구'}
    const patch = {...old,live:'found' as const,name:'카카오 이름',address:'대구 수성구',region:'대구',latitude:35.8,longitude:128.6}
    expect(mapLookups([old,legacy],undefined,false,'').ids).toEqual([])
    expect(mapLookups([old,legacy],undefined,false,'대구').ids).toEqual(['5'])
    expect(mapLookups([old,legacy],old,false,'').ids).toEqual(['4'])
    const rows = mergeLocations({ok:true,items:[old,legacy]},[patch]).items!
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({name:'기존 기록',address:'미상',region:'미상',latitude:35.8})
    expect(regionOf(rows[0])).toBe('')
    expect(matchesPlace(rows[0],'기존 기록')).toBe(true)
    expect(matchesPlace(rows[0],'수성구')).toBe(false)
})

it('does not wait for a pending pin on plain detail or block a manual retry after a failed pin',async()=>{
    vi.useFakeTimers()
    vi.stubGlobal('document',{hidden:false})
    const original = {...place(1),name:'우리 카페 1',region:'대구'}
    let release!: (response:Response)=>void
    const fetcher = vi.fn().mockResolvedValueOnce(response([original]))
        .mockReturnValueOnce(new Promise(resolve=>{release=resolve}))
    vi.stubGlobal('fetch',fetcher)
    const request = vi.fn().mockResolvedValueOnce(active)
        .mockResolvedValueOnce({ok:true,place:{...original}})
        .mockResolvedValueOnce({ok:true,place:{...original,live:'found',latitude:35.8,longitude:128.6}})
    const lookup = sessionLookup(request)
    await lookup.run('state')
    const stream = lookup.list('visited',new AbortController().signal)
    await stream.next()
    const close = lookup.demand.pins([original.id])
    const pending = stream.next()
    await vi.advanceTimersByTimeAsync(100)
    expect((await lookup.run('detail',{id:'1'})).place?.name).toBe(original.name)
    expect(request).toHaveBeenLastCalledWith('detail',{id:'1'},[])
    release(response([{...original,live:'missing'}]))
    await pending
    const result = await lookup.run('detail',{id:'1',location:true})
    expect(request).toHaveBeenLastCalledWith('detail',{id:'1',location:true},[])
    expect(result.place?.latitude).toBe(35.8)
    close()
    await stream.return(undefined)
})
