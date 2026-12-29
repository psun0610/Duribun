import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/journal/places/route'
import type { Result } from './types'

const gateway = vi.hoisted(() => vi.fn())
vi.mock('./gateway', async original => ({...await original<typeof import('./gateway')>(), gateway}))

const scope = {userId:crypto.randomUUID(), coupleId:crypto.randomUUID(), known:[], kind:'visited'}
const active = {ok:true, status:'active', self:{id:scope.userId}, coupleId:scope.coupleId}
const place = (index: number) => ({
    id:crypto.randomUUID(), kind:'visited', name:'카카오맵 장소', version:1, autoCategory:true,
    providerId:String(index), liveQuery:'private-' + index, category:null,
})
const page = (items: unknown[], total = items.length, offset = 0) =>
    ({ok:true, items, hasMore:offset + items.length < total, total})
const origin = 'https://example.org'
const request = (fields: object = {}, headers: Record<string,string> = {}) =>
    new Request(origin + '/api/journal/places', {
        method:'POST', headers:{origin, 'content-type':'application/json', ...headers},
        body:JSON.stringify({...scope, ...fields}),
    })
const decode = (text: string): Result[] => text.trim().split('\n').map(line => JSON.parse(line))
const lines = async (req = request()) => decode(await (await POST(req)).text())
const call = vi.fn()
const fetcher = vi.fn()
const deferred = () => {
    let resolve!: () => void
    const promise = new Promise<void>(done => { resolve = done })
    return {promise,resolve}
}
beforeEach(() => {
    vi.stubEnv('KAKAO_REST_API_KEY', 'mock')
    vi.stubGlobal('fetch', fetcher)
    gateway.mockResolvedValue({uid:scope.userId, call})
    call.mockResolvedValue(active)
})
afterEach(() => {
    vi.resetAllMocks()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

it('rejects foreign origins, arbitrary queries and oversized bodies before access', async () => {
    for (const req of [
        request({}, {origin:'https://elsewhere.org'}), request({}, {'content-type':'text/plain'}),
        request({query:'untrusted'}), request({known:['bad']}), request({kind:'all'}),
        request({ids:null}), request({ids:['untrusted']}), request({ids:[], query:'untrusted'}),
        request({ids:Array(21).fill(scope.userId)}),
        request({changedIds:null}), request({changedIds:[]}), request({changedIds:['bad']}),
        request({changedIds:Array(21).fill(scope.userId)}), request({ids:[],changedIds:[scope.userId]}),
        request({known:Array(501).fill(scope.userId)}), request({kind:'a'.repeat(25_000)}),
        request({}, {'content-length':'90000'}),
    ]) expect((await POST(req)).status).toBe(400)
    expect(gateway).not.toHaveBeenCalled()
})

it('checks the signed-in user and current couple before any journal read', async () => {
    gateway.mockResolvedValueOnce(null)
    expect((await POST(request())).status).toBe(401)
    expect((await POST(request({userId:crypto.randomUUID()}))).status).toBe(401)
    expect(await lines(request({coupleId:crypto.randomUUID()}))).toEqual([{ok:false,error:'forbidden'}])
    call.mockResolvedValueOnce({...active, status:'locked'})
    expect(await lines()).toEqual([{ok:false,error:'locked'}])
    expect(call.mock.calls).toEqual([['state'], ['state']])
    expect(fetcher).not.toHaveBeenCalled()
})

it.each([[20,200,10], [250,200,1], [250,512,3]])(
    'loads %i-row pages for %i places using %i list RPCs, bounded and in order', async (size,total,count) => {
        const records = Array.from({length:total}, () => ({id:crypto.randomUUID(), kind:'visited'}))
        let pending = 0
        let peak = 0
        call.mockImplementation(async (action, input) => {
            if (action === 'state') return active
            expect(action).toBe('list')
            const {offset} = input
            expect(input).toEqual({kind:'visited', filter:'all', snapshot:true, offset})
            peak = Math.max(peak, ++pending)
            await Promise.resolve()
            pending--
            return page(records.slice(offset, offset + size), total, offset)
        })
        const [first, end] = await lines()
        expect(first.items).toEqual(records)
        expect(first).toMatchObject({total,hasMore:false})
        expect(end).toEqual({ok:true})
        expect(peak).toBe(Math.max(1, Math.min(3, count - 1)))
        expect(call.mock.calls.filter(([action]) => action === 'list')).toHaveLength(count)
        expect(fetcher).not.toHaveBeenCalled()
    })

it('delivers neither partial records nor queries when pages disagree or access changes', async () => {
    const records = Array.from({length:20}, (_,i) => place(i))
    for (const last of [page([records[0]],21,20), page([],21,20), page([place(20)],22,20),
        page([{...place(20),kind:'candidate'}],21,20), {ok:false,error:'locked'}]) {
        call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records,21)).mockResolvedValueOnce(last)
        expect(await lines()).toEqual([{ok:false,error:last.ok ? 'conflict' : 'locked'}])
    }
    expect(fetcher).not.toHaveBeenCalled()
})

it('resolves an authored place only for an explicit ID and sends its current branch as a temporary label', async () => {
    const row = {...place(1),userPlaceName:'내가 쓴 제목',userRegionCode:'서울',visitTime:'07:10',categoryDeferred:true}
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page([{...row}]))
    const [snapshot, end] = await lines()
    expect(snapshot.items?.[0]).toMatchObject({name:row.userPlaceName,region:'서울',visitTime:'07:10',category:'pending',live:'loading'})
    expect(snapshot.lookupIds).toBeUndefined()
    expect(end).toEqual({ok:true})
    expect(fetcher).not.toHaveBeenCalled()
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page([row]))
    fetcher.mockResolvedValueOnce(Response.json({documents:[{
        id:'1',x:'127',y:'37',place_name:'현재 상호',address_name:'서울 중구',category_group_code:'CE7',
    }]}))
    const [patch] = await lines(request({ids:[row.id]}))
    expect(fetcher).toHaveBeenCalledOnce()
    expect(patch.items?.[0]).toMatchObject({name:row.userPlaceName,region:'서울',liveName:'현재 상호',category:'pending'})
    expect(JSON.stringify(patch)).not.toMatch(/visitTime|providerId|liveQuery|memo/)
})

it('streams 200 clean records but resolves only the latest one when there is no podium', async () => {
    const records = Array.from({length:200}, (_,i) => place(i))
    records[199].liveQuery = records[0].liveQuery
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    const gate = deferred()
    let pending = 0
    let peak = 0
    fetcher.mockImplementation(async (url: URL) => {
        peak = Math.max(peak, ++pending)
        await gate.promise
        pending--
        const id = url.searchParams.get('query')!.split('-')[1]
        const ids = id === '0' ? ['0','199'] : [id]
        return Response.json({documents:ids.map(id => ({
            id, x:'127', y:'37', place_name:'shop' + id, address_name:'서울', category_group_code:'CE7',
        }))})
    })
    const output = await POST(request({known:[records[1].id]}))
    expect(output.headers.get('cache-control')).toContain('no-store')
    expect(output.headers.get('content-type')).toContain('application/x-ndjson')
    const reader = output.body!.getReader()
    const read = async () => new TextDecoder().decode((await reader.read()).value)
    const text = await read()
    const [initial] = decode(text)
    expect(initial.items).toHaveLength(200)
    expect(initial.lookupIds).toEqual([records[0].id])
    expect(initial.items?.[0]).toMatchObject({live:'loading',category:'pending'})
    expect(initial.items?.[1]).not.toHaveProperty('live')
    gate.resolve()
    let patches = ''
    for (let chunk = await read(); chunk; chunk = await read()) patches += chunk
    expect(text + patches).not.toMatch(/private-|liveQuery/)
    const updates = decode(patches)
    expect(updates.pop()).toEqual({ok:true})
    expect(updates[0].items?.map(item => item.name)).toEqual(['shop0'])
    const items = updates.flatMap(update => update.items!)
    expect(items).toHaveLength(1)
    expect(initial.items?.[199].live).toBe('loading')
    expect(items.every(item => item.live === 'found' && item.category === 'cafe')).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(peak).toBe(1)
})

it('prioritizes the latest visit and the default podium without replaying private data', async () => {
    const records = Array.from({length:10}, (_,i) => ({
        ...place(i), category:'restaurant', autoCategory:false, date:'2026-12-01',
        recordedAt:'2026-12-0' + (i + 1), myRated:true, partnerRated:true, average:(i + 1)/2,
        preview:'own', partnerPreview:'theirs', thumbnail:'image', memo:'note',
    }))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    fetcher.mockImplementation(() => Response.json({documents:[]}))
    const [snapshot, first, next] = await lines()
    expect(snapshot.items?.map(item => item.id)).toEqual(records.map(item => item.id))
    expect(first.items?.map(item => item.id)).toEqual([0,7,8,9].map(index => records[index].id))
    expect(next).toEqual({ok:true})
    expect(fetcher).toHaveBeenCalledTimes(4)
    expect(JSON.stringify([first,next])).not.toMatch(/providerId|preview|partnerPreview|thumbnail|memo|average/)
})

it('drops zero-pick entries and distinguishes an empty snapshot from end of stream', async () => {
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page([{...place(0),kind:'candidate'}]))
    const [snapshot,end] = await lines(request({kind:'candidate'}))
    expect(snapshot.items).toEqual([])
    expect(end).toEqual({ok:true})
    expect(fetcher).not.toHaveBeenCalled()
})

it('does not fill unused initial slots after a known place or a tie', async () => {
    const records = Array.from({length:200}, (_,i) => ({
        ...place(i), category:'restaurant', autoCategory:false, myRated:true, partnerRated:true,
        average:i === 0 ? 4 : 5, date:'2026-12-01',
    }))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    fetcher.mockImplementation(() => Response.json({documents:[]}))
    await lines(request({known:[records[0].id]}))
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('resolves just the newest recorded candidate on the initial request', async () => {
    const records = Array.from({length:10}, (_,i) => ({
        ...place(i), kind:'candidate', mine:true, recordedAt:'2026-12-' + (10 + i),
    }))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    fetcher.mockImplementation(() => Response.json({documents:[]}))
    const [,patch,end] = await lines(request({kind:'candidate'}))
    expect(patch.items?.map(row => row.id)).toEqual([records[9].id])
    expect(end).toEqual({ok:true})
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('delivers only changed records in current order and prioritizes their newest lookup', async () => {
    const records = Array.from({length:200}, (_,i) => ({...place(i),version:i+1}))
    const order = records.map(p => p.id)
    const versions = records.map(p => p.version)
    const changedIds = [order[199],crypto.randomUUID(),order[0]]
    const counts = {visited:200,candidate:12,legacy:0}
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({
        ...page([records[0],records[199]]), total:200, order, versions, counts, regions:['서울'],
    })
    fetcher.mockResolvedValue(Response.json({documents:[]}))
    const result = await lines(request({changedIds, known:[order[199]]}))
    expect(call).toHaveBeenCalledWith('list',{kind:'visited',filter:'all',offset:0,snapshot:true,changedIds})
    const [data,patch,end] = result
    expect(data).toMatchObject({total:200,order,versions,counts,regions:['서울'],hasMore:false})
    expect(data.items?.map(p => p.id)).toEqual([order[0],order[199]])
    expect(data.items?.[0].live).toBe('loading')
    expect(data.items?.[1]).not.toHaveProperty('live')
    expect(JSON.stringify(result)).not.toMatch(/liveQuery|private-/)
    expect(patch.items?.map(p => p.id)).toEqual([order[0]])
    expect(end).toEqual({ok:true})
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('supports removed records and keeps location-only reads free of order and card metadata', async () => {
    const placeA = place(0)
    const order = [placeA.id]
    const versions = [placeA.version]
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({...page([]),order,versions,total:1})
    expect(await lines(request({changedIds:[crypto.randomUUID()]}))).toEqual([
        {...page([]),order,versions,total:1},{ok:true},
    ])
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({...page([placeA]),order,versions})
    fetcher.mockResolvedValue(Response.json({documents:[]}))
    const output = await lines(request({ids:order}))
    expect(call).toHaveBeenCalledWith('list',{kind:'visited',filter:'all',offset:0,snapshot:true,changedIds:order})
    expect(output[0].items?.map(p => p.id)).toEqual(order)
    expect(JSON.stringify(output)).not.toMatch(/order|versions|total|liveQuery|private-|providerId/)
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('uses a complete snapshot on older DBs or invalid subsets and never retries access denial', async () => {
    const rows = Array.from({length:21}, (_,i) => ({id:crypto.randomUUID(),kind:'visited',version:i+1}))
    const order = rows.map(p => p.id)
    const changedIds = [order[0]]
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(rows.slice(0,20),21))
        .mockResolvedValueOnce(page(rows.slice(20),21,20))
    expect(await lines(request({changedIds}))).toEqual([page(rows),{ok:true}])
    const versions = rows.map(p => p.version)
    const correct = {...page([rows[0]]),order,versions,total:21}
    for (const invalid of [
        {...correct,order:[order[1],...order.slice(1)]},
        {...correct,versions:undefined}, {...correct,versions:versions.slice(1)},
        {...correct,versions:[2,...versions.slice(1)]},
        {...correct,versions:[1,0,...versions.slice(2)]},
        {...correct,versions:[1,1.5,...versions.slice(2)]},
        {...correct,items:[]}, {...correct,items:[rows[0],rows[1]]},
        {...correct,items:[{...rows[0],kind:'candidate'}]}, {ok:false,error:'invalid'},
    ]) {
        call.mockResolvedValueOnce(active).mockResolvedValueOnce(invalid).mockResolvedValueOnce(page(rows))
        expect(await lines(request({changedIds}))).toEqual([page(rows),{ok:true}])
        expect(call).toHaveBeenLastCalledWith('list',{kind:'visited',filter:'all',offset:0,snapshot:true})
    }
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({ok:false,error:'locked'})
    expect(await lines(request({changedIds}))).toEqual([{ok:false,error:'locked'}])
    expect(call).toHaveBeenLastCalledWith('list',expect.objectContaining({changedIds}))
    expect(fetcher).not.toHaveBeenCalled()
})

it('resolves only 20 requested IDs among 200 authorized records, four queries at a time', async () => {
    const records = Array.from({length:200}, (_,i) => place(i))
    const ids = records.slice(-20).map(row => row.id)
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    let pending = 0
    let peak = 0
    fetcher.mockImplementation(async () => {
        peak = Math.max(peak, ++pending)
        await Promise.resolve()
        pending--
        return Response.json({documents:[]})
    })
    const output = await lines(request({ids}))
    expect(output).toHaveLength(2)
    expect(output[0].items?.map(row => row.id)).toEqual(ids)
    expect(output[1]).toEqual({ok:true})
    expect(fetcher).toHaveBeenCalledTimes(20)
    expect(peak).toBe(4)
})

it('deduplicates IDs and queries, excluding known, unrelated and foreign places', async () => {
    const records = Array.from({length:5}, (_,i) => ({...place(i), liveQuery:'shared'}))
    const [a,b,c] = records.map(row => row.id)
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    fetcher.mockImplementation(() => Response.json({documents:[]}))
    const [patch,end] = await lines(request({ids:[a,a,b,c,crypto.randomUUID()],known:[c]}))
    expect(patch.items?.map(row => row.id)).toEqual([a,b])
    expect(JSON.stringify(patch)).not.toMatch(/liveQuery|shared|providerId|total/)
    expect(end).toEqual({ok:true})
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('emits an empty patch and no snapshot if no requested ID belongs to the current list', async () => {
    for (const ids of [[],[crypto.randomUUID()]]) {
        call.mockResolvedValueOnce(active).mockResolvedValueOnce(page([place(0)]))
        expect(await lines(request({ids}))).toEqual([{ok:true,items:[]},{ok:true}])
    }
    expect(fetcher).not.toHaveBeenCalled()
})

it('signals rate limits instead of starting further queries or clearing unresolved entries', async () => {
    const records = Array.from({length:20}, (_,i) => place(i))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    fetcher.mockResolvedValue(new Response(null,{status:429}))
    expect(await lines(request({ids:records.map(row => row.id)}))).toEqual([{ok:false,error:'rate_limit'}])
    expect(fetcher).toHaveBeenCalledTimes(4)
})

it('stops updates if the couple is locked while a provider lookup is in progress', async () => {
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page([place(0)]))
        .mockResolvedValueOnce({...active,status:'locked'})
    fetcher.mockResolvedValue(Response.json({documents:[]}))
    const [, ...rest] = await lines()
    expect(rest).toEqual([{ok:false,error:'locked'}])
})

it('cancels outbound requests and prevents new ones after the reader closes', async () => {
    const records = Array.from({length:20}, (_,i) => place(i))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(page(records))
    const started = deferred()
    fetcher.mockImplementation((_url: URL, {signal}: RequestInit) => new Promise((_resolve,reject) => {
        signal?.addEventListener('abort', () => reject(Error('cancelled')))
        started.resolve()
    }))
    const reader = (await POST(request({ids:records.map(row => row.id)}))).body!.getReader()
    const pending = reader.read()
    await started.promise
    await reader.cancel()
    await pending
    expect(fetcher).toHaveBeenCalledTimes(4)
    expect(fetcher.mock.calls.every(([,init]) => init.signal.aborted)).toBe(true)
})
