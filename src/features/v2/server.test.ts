import sharp from 'sharp'
import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { GET as cleanup } from '@/app/api/cron/couple-cleanup/route'
import { GET as photo } from '@/app/api/photo/route'
import { convertPhoto, safePath } from './image'
import { maxPhotoBytes, partBytes } from './types'
import { locateV2, runV2, searchV2, uploadPart } from './actions'
import { uploadV2 } from './upload'
import { kakaoHit, isVerified } from './kakao'

const { call, download, remove, rpc, upload, session } = vi.hoisted(() => ({
    call: vi.fn(), download: vi.fn(), remove: vi.fn(), rpc: vi.fn(), upload: vi.fn(),
    session: vi.fn(),
}))
vi.mock('./gateway', async importOriginal => ({
    ...await importOriginal<typeof import('./gateway')>(),
    gateway: async () => session() === false ? null : { uid: 'user', call },
}))
vi.mock('@/lib/supabase/admin', () => ({
    createAdminSupabaseClient: () => ({
        rpc, storage: { from: () => ({ download, remove, upload }) },
    }),
}))
afterEach(() => {
    vi.resetAllMocks()
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
})

const image = () => sharp({
    create: { width: 800, height: 400, channels: 3, background: 'pink' },
})

it('routes pair writes through authenticated, idempotent RPCs', async () => {
    const coupleId = crypto.randomUUID()
    const changes = [
        ['create', {}],
        ['pairSettings', { coupleId, name: '', startedOn: null, revision: 0 }],
        ['guide', { coupleId, guide: 'done' }],
        ['proposePet', { coupleId, name: '두리', species: 'bear', revision: 1 }],
        ['acceptPet', { coupleId, revision: 2 }],
        ['equip', { coupleId, revision: 0, item: 'none', pose: 'none' }],
        ['equip', { coupleId, revision: 1, item: 'none', pose: 'none', reaction: 'wiggle' }],
    ] as const
    for (const [action, fields] of changes) {
        const requestId = crypto.randomUUID()
        const input = { ...fields, requestId }
        expect((await runV2(action, fields)).error).toBe('invalid')
        session.mockReturnValueOnce(false)
        expect((await runV2(action, input)).error).toBe('unauthorized')
        expect(call).not.toHaveBeenCalled()
        call.mockResolvedValueOnce({ ok: false, error: 'unavailable' })
            .mockResolvedValueOnce({ ok: true, result: { ok: true } })
        expect(await runV2(action, input)).toEqual({ ok: true })
        expect(call.mock.calls).toEqual([[action, input], ['receipt', { requestId }]])
        call.mockClear()
    }
})

it('requires a versioned place and photo for a cover and ignores client-supplied visibility', async () => {
    const input = { requestId: crypto.randomUUID(), id: crypto.randomUUID(), photoId: crypto.randomUUID(), version: 3 }
    for (const invalid of [
        { requestId: undefined }, { id: 'missing' }, { photoId: null }, { photoId: 'v2/other/file.webp' },
        { photoConsents: {} }, ...[0, -1, 1.5, '1', undefined, 2147483648].map(version => ({ version })),
    ]) {
        expect((await runV2('setCover', { ...input, ...invalid })).error).toBe('invalid')
    }
    session.mockReturnValueOnce(false)
    expect((await runV2('setCover', input)).error).toBe('unauthorized')
    expect(call).not.toHaveBeenCalled()

    call.mockResolvedValueOnce({ ok: false, error: 'conflict' })
    expect((await runV2('setCover', { ...input, thumbnail: 'forged', mine: true, shareIncluded: true })).error).toBe('conflict')
    expect(call.mock.calls).toEqual([['setCover', input]])
})

it('recovers a saved cover from its receipt without issuing a second write', async () => {
    const input = { requestId: crypto.randomUUID(), id: crypto.randomUUID(), photoId: crypto.randomUUID(), version: 1 }
    const saved = { ok: true, id: input.id }
    call.mockResolvedValueOnce({ ok: false, error: 'unavailable' }).mockResolvedValueOnce({ ok: true, result: saved })
    expect(await runV2('setCover', input)).toEqual(saved)
    expect(call.mock.calls).toEqual([['setCover', input], ['receipt', { requestId: input.requestId }]])
})

it('rejects invalid reactions before sending the equip action', async () => {
    const input = { requestId: crypto.randomUUID(), coupleId: crypto.randomUUID(), revision: 1, item: 'none', pose: 'none' }
    for (const reaction of [null, 'unknown', ' spin', ['heart'], 0, false]) {
        expect((await runV2('equip', { ...input, reaction })).error).toBe('invalid')
    }
    expect(call).not.toHaveBeenCalled()
})

it.each(['jpeg','png','webp'] as const)('re-encodes %s, discards EXIF and limits thumbnails', async format => {
    const input = await image().withMetadata({ orientation: 6 }).toFormat(format).toBuffer()
    expect((await sharp(input).metadata()).exif).toBeDefined()
    const output = await sharp(await convertPhoto(input, true)).metadata()
    expect(output.format).toBe('webp')
    expect(output.exif).toBeUndefined()
    expect(output.width).toBe(192)
    expect(output.height).toBe(384)
})
it('rejects disguised, unsupported, oversized and truncated bytes', async () => {
    for (const input of [Buffer.from('x'), await image().gif().toBuffer(),
        Buffer.alloc(maxPhotoBytes + 1), (await image().jpeg().toBuffer()).subarray(0, 60)]) {
        await expect(convertPhoto(input)).rejects.toThrow()
    }
})

it('does not download without permission or return bytes after a lock', async () => {
    const request = new Request('https://example.org/api/photo?path=v2/user/file.webp')
    expect(safePath('v2/../x')).toBe(false)
    call.mockResolvedValueOnce({ ok: false })
    expect((await photo(request)).status).toBe(404)
    expect(download).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false })
    download.mockResolvedValue({ data: new Blob(['bytes']) })
    const denied = await photo(request)
    expect(denied.status).toBe(404)
    expect(denied.headers.get('cache-control')).toContain('no-store')
    expect(await denied.text()).toBe('')
})

it('checks receipts before retrying uploads, rejects forged chunk counts', async () => {
    const data = new FormData()
    data.set('requestId', crypto.randomUUID())
    data.set('id', crypto.randomUUID())
    data.set('file', new File([new Uint8Array(partBytes + 1)], 'photo.jpg'))
    expect((await uploadPart(data, 1, 5)).ok).toBe(false)
    const photoId = crypto.randomUUID()
    call.mockResolvedValue({ ok: true, result: { ok: true, photoId } })
    expect(await uploadV2(data)).toEqual({ ok: true, photoId })
    expect(upload).not.toHaveBeenCalled()
})

it('accepts per-photo boolean choices only on a review, independently of photo categories', async () => {
    const id = crypto.randomUUID()
    const fields = { requestId: crypto.randomUUID(), id: crypto.randomUUID() }
    const tooMany = Object.fromEntries(Array.from({ length: 11 }, () => [crypto.randomUUID(), false]))
    for (const photoConsents of [null, [], { [id]: 'false' }, { invalid: true }, tooMany]) {
        expect((await runV2('review', { ...fields, photoConsents })).error).toBe('invalid')
    }
    const input = { ...fields, photoCategories: { [id]: 'place' }, photoConsents: { [id]: false } }
    expect((await runV2('deletePhoto', input)).error).toBe('invalid')
    expect(call).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ ok: true })
    expect((await runV2('review', input)).ok).toBe(true)
    expect(call).toHaveBeenCalledWith('review', input)
})

it('requires approved staging before upload and keeps the final link transactional', async () => {
    const data = new FormData()
    data.set('requestId', crypto.randomUUID())
    data.set('id', crypto.randomUUID())
    data.set('file', new File([new Uint8Array(await image().jpeg().toBuffer())], 'photo.jpg'))
    call.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: 'locked' })
    expect((await uploadV2(data)).error).toBe('locked')
    expect(upload).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: true })
        .mockResolvedValueOnce({ ok: false, error: 'photo_limit' })
    upload.mockResolvedValue({ error: null })
    expect((await uploadV2(data)).error).toBe('photo_limit')
    expect(upload).toHaveBeenCalledOnce()
    expect(call.mock.calls.map(args => args[0])).toEqual([
        'receipt','stagePhoto','receipt','stagePhoto','addPhoto',
    ])
    expect(remove).not.toHaveBeenCalled()
})

it('refuses internal actions and detects changes to search fields while permitting category edits', async () => {
    expect((await runV2('addPhoto' as never)).ok).toBe(false)
    expect((await searchV2(' ')).ok).toBe(false)
    expect(call).not.toHaveBeenCalled()
    vi.stubEnv('KAKAO_REST_API_KEY', 'test')
    const hit = kakaoHit({ id: '1', place_name: '소담', address_name: '서울', x: '127', y: '37' }, 'test')
    expect(hit?.category).toBeNull()
    expect(hit).toMatchObject({latitude:37,longitude:127})
    expect(isVerified({ ...hit, category: 'cafe' })).toBe(true)
    expect(isVerified({ ...hit, name: 'changed' })).toBe(false)
})

const active = { ok:true, status:'active' }
const store = {
    id:'17', place_url:'https://place.map.kakao.com/17', place_name:'두리식당 본점',
    address_name:'서울 중구 예시동 1', road_address_name:'서울 중구 예시길 2',
    category_name:'음식점', x:'127', y:'37',
}
function provider(documents:unknown[] = [store]) {
    vi.stubEnv('KAKAO_REST_API_KEY','test')
    const fetcher = vi.fn().mockImplementation(async () => Response.json({documents}))
    vi.stubGlobal('fetch',fetcher)
    return fetcher
}

it('keeps keyword and address requests behind membership',async()=>{
    const fetcher = provider()
    session.mockReturnValueOnce(false)
    expect((await searchV2('두리')).error).toBe('unauthorized')
    call.mockResolvedValue({ok:true,status:'waiting'})
    expect((await searchV2('두리')).error).toBe('locked')
    expect((await searchV2('두리', 2)).error).toBe('locked')
    expect((await locateV2({address:store.address_name})).error).toBe('locked')
    expect(fetcher).not.toHaveBeenCalled()
})

it('rejects invalid keyword pages before any lookup and checks later page membership', async () => {
    const fetcher = provider()
    for (const page of [0, -1, 1.5, 4, 45, NaN, Infinity, '2', null]) {
        expect((await searchV2('두리', page as number)).error).toBe('invalid')
    }
    expect(session).not.toHaveBeenCalled()
    session.mockReturnValueOnce(false)
    expect((await searchV2('두리', 3)).error).toBe('unauthorized')
    expect(fetcher).not.toHaveBeenCalled()
})

function keywordPage(documents: unknown[], isEnd = false, count = 45) {
    return Response.json({ documents, meta: { is_end: isEnd, pageable_count: count, total_count: 500 } })
}

it('fetches one keyword page at a time, preserving matches and a signed selection on later pages', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([{ ...store, id:'bad' }]))
        .mockResolvedValueOnce(keywordPage([store]))
        .mockResolvedValueOnce(keywordPage([]))
    const matches = [{ providerId:'17', kind:'visited' }]
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(active)
        .mockResolvedValueOnce({ ok:true, matches }).mockResolvedValueOnce(active)
    expect(await searchV2('두리')).toEqual({ ok:true, hits:[], nextPage:2 })
    expect(fetcher).toHaveBeenCalledOnce()
    const second = await searchV2(' 두리 ', 2)
    expect(second).toMatchObject({ ok:true, hits:[{ providerId:'17' }], matches, nextPage:3 })
    expect(isVerified({ ...second.hits?.[0], query:'두리' })).toBe(true)
    expect(call).toHaveBeenLastCalledWith('match', { providerIds:['17'] })
    expect(await searchV2('두리', 3)).toEqual({ ok:true, hits:[] })
    expect(fetcher.mock.calls.map(([url]) => Object.fromEntries(url.searchParams))).toEqual(
        ['1','2','3'].map(page => ({ query:'두리', size:'15', page })))
})

it('stops on the last keyword page, on the pageable count or when rate limited', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([], true))
        .mockResolvedValueOnce(keywordPage([], false, 30))
        .mockResolvedValueOnce(new Response(null, {status:429}))
    call.mockResolvedValue(active)
    expect(await searchV2('두리', 2)).toEqual({ ok:true, hits:[] })
    expect(await searchV2('두리', 2)).toEqual({ ok:true, hits:[] })
    expect(await searchV2('두리', 2)).toEqual({ ok:false, error:'rate_limit' })
    expect(fetcher).toHaveBeenCalledTimes(3)
})

it('binds the original query and sends only the user fields and ID to the database',async()=>{
    const fetcher = provider()
    call.mockResolvedValueOnce(active).mockResolvedValue({ok:true})
    const hit = (await searchV2('  두리  ')).hits?.[0]
    expect(hit).toMatchObject({name:store.place_name, latitude:37, longitude:127})
    expect(fetcher).toHaveBeenCalledWith(expect.any(URL),expect.objectContaining({cache:'no-store'}))
    expect(call).toHaveBeenLastCalledWith('match',{providerIds:['17']})
    const fields = {requestId:crypto.randomUUID(), kind:'visited', category:'activity', memo:'메모', date:null}
    const input = {...hit, ...fields, query:'두리'}
    for (const changed of [{providerId:'27'},{query:store.place_name},{address:'서울'},{pin:{latitude:37,longitude:127}}]) {
        expect((await runV2('register',{...input,...changed})).error).toBe('invalid')
    }
    expect((await runV2('register',input)).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register',{
        ...fields, providerId:'17', userName:'카카오맵 장소', userAddress:'미상', liveQuery:'두리',
    })
})

it('checks the independently typed building again, storing neither coordinates nor geocoder fields',async()=>{
    const address = '서울특별시 중구 예시길 2'
    const fetcher = provider([{address_name:store.address_name,road_address:{address_name:store.road_address_name},x:'127',y:'37'}])
    call.mockResolvedValue(active)
    const result = await locateV2({address})
    expect(result.location).toMatchObject({latitude:37,longitude:127,address})
    expect(Object.fromEntries(fetcher.mock.calls[0][0].searchParams)).toEqual({
        query:address, size:'15', analyze_type:'exact',
    })
    const fields = {requestId:crypto.randomUUID(), name:'우리 장소', address, category:'cafe', kind:'candidate'}
    expect((await runV2('register',{...fields,resolved:true})).ok).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(call).toHaveBeenLastCalledWith('register',{...fields,liveQuery:address})
    for (const bad of ['서울 중구','서울 중구 예시길 21','서울 중구 예시길']) {
        expect((await runV2('register',{...fields,address:bad,resolved:true})).error).toBe('not_found')
    }
    provider([store,store])
    expect((await locateV2({address:store.address_name})).error).toBe('ambiguous')
})

it('deduplicates only within a read, matches strictly by ID and keeps the original review type',async()=>{
    const fetcher = provider([{...store,id:'32',place_name:'다른 지점'},store])
    const entry = {id:crypto.randomUUID(),providerId:'17',liveQuery:'두리',category:'activity',name:'카카오맵 장소'}
    call.mockResolvedValueOnce({ok:true,items:[{...entry},{...entry,id:crypto.randomUUID(),providerId:'33'}]})
    const result = await runV2('list')
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(result.items?.[0]).toMatchObject({name:store.place_name,address:store.road_address_name,
        category:'activity',live:'found',region:'서울',longitude:127})
    expect(result.items?.[1]).toMatchObject({live:'missing',name:'카카오맵 장소'})
    expect(JSON.stringify(result)).not.toContain('liveQuery')
    call.mockResolvedValueOnce({ok:true,place:{...entry}})
    fetcher.mockResolvedValueOnce(new Response('',{status:429}))
    expect((await runV2('detail')).place).toMatchObject({live:'missing',name:'카카오맵 장소'})
    expect(fetcher).toHaveBeenCalledTimes(2)
})

it('continues a shared live query only for missing IDs and keeps earlier matches', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([store]))
        .mockResolvedValueOnce(keywordPage([
            { ...store, place_name:'중복' },
            { ...store, id:'21', place_name:'두리 분점', x:'128' },
        ]))
    const items = ['17','21'].map(providerId => ({ id:crypto.randomUUID(), providerId, liveQuery:'두리' }))
    call.mockResolvedValueOnce({ ok:true, items })
    const result = await runV2('list')
    expect(result.items).toMatchObject([
        { name:store.place_name, live:'found', longitude:127 },
        { name:'두리 분점', live:'found', longitude:128 },
    ])
    expect(JSON.stringify(result)).not.toContain('liveQuery')
    expect(fetcher.mock.calls.map(([url]) => url.searchParams.get('page'))).toEqual(['1','2'])
})

it('resolves a later-page registration on fresh detail reads and never uses an unrelated ID', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([store], true))
        .mockResolvedValueOnce(keywordPage([{ ...store, id:'18' }]))
        .mockResolvedValueOnce(keywordPage([{ ...store, id:'19' }]))
        .mockResolvedValueOnce(keywordPage([store], true))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({ ok:true }).mockResolvedValueOnce({ ok:true })
    const hit = (await searchV2('두리', 3)).hits![0]
    const fields = { requestId:crypto.randomUUID(), kind:'candidate', category:'cafe' }
    expect((await runV2('register', { ...hit, ...fields, query:'두리' })).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register', {
        ...fields, providerId:'17', userName:'카카오맵 장소', userAddress:'미상', liveQuery:'두리',
    })
    call.mockResolvedValueOnce({ ok:true, place:{ id:crypto.randomUUID(), providerId:'17', liveQuery:'두리' } })
    expect((await runV2('detail')).place).toMatchObject({ live:'found', name:store.place_name, longitude:127 })
    expect(fetcher.mock.calls.map(([url]) => url.searchParams.get('page'))).toEqual(['3','1','2','3'])
})

it('bounds a full list of unresolved live queries and prioritizes first pages', async () => {
    const fetcher = provider().mockImplementation(async () => keywordPage([store]))
    const items = Array.from({ length:20 }, (_, index) => ({
        id:crypto.randomUUID(), providerId:'99', liveQuery:'두리 ' + index,
    }))
    call.mockResolvedValueOnce({ ok:true, items })
    const result = await runV2('list')
    expect(result.items?.every(place => place.live === 'missing')).toBe(true)
    const pages = fetcher.mock.calls.map(([url]) => url.searchParams.get('page'))
    expect(pages).toHaveLength(60)
    expect(pages.slice(0, 20)).toEqual(Array(20).fill('1'))
    expect(pages.filter(page => page === '3')).toHaveLength(20)
})

it('preserves resolved locations when a following page is rate limited', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([store]))
        .mockResolvedValueOnce(new Response(null, { status:429 }))
    const items = ['17','21'].map(providerId => ({ id:crypto.randomUUID(), providerId, liveQuery:'두리' }))
    call.mockResolvedValueOnce({ ok:true, items })
    expect((await runV2('list')).items).toMatchObject([{ live:'found' }, { live:'missing' }])
    expect(fetcher).toHaveBeenCalledTimes(2)
})

it('does not query for legacy places, already visible rows, or denied reads',async()=>{
    const fetcher = provider()
    const id = crypto.randomUUID()
    call.mockResolvedValueOnce({ok:true,items:[{id,liveQuery:'두리'}, {name:'직접 등록'}]})
    expect(await runV2('list',{},[id])).toEqual({ok:true,items:[{id},{name:'직접 등록'}]})
    call.mockResolvedValueOnce({ok:false,error:'locked'})
    expect((await runV2('detail')).error).toBe('locked')
    expect(fetcher).not.toHaveBeenCalled()
})

it('retains failed cleanup work and acknowledges only a successful retry', async () => {
    vi.stubEnv('CRON_SECRET', 'test')
    const request = new NextRequest('https://example.org', { headers: { Authorization: 'Bearer test' } })
    expect((await cleanup(new NextRequest('https://example.org'))).status).toBe(401)
    const paths = ['v2/user/test.webp']
    const pending = { data: { paths, overdue: 0 } }
    rpc.mockResolvedValueOnce(pending).mockResolvedValueOnce(pending)
        .mockResolvedValueOnce({ data: { paths: [], overdue: 0 } })
    remove.mockResolvedValueOnce({ error: {} }).mockResolvedValueOnce({ error: null })
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await cleanup(request)).status).toBe(500)
    expect(rpc).toHaveBeenCalledOnce()
    expect((await cleanup(request)).status).toBe(200)
    expect(rpc).toHaveBeenLastCalledWith('v2_cleanup', { p_removed: paths })
    log.mockRestore()
})

it('sends only a pending flag instead of the suggested rubric',async()=>{
    provider()
    call.mockResolvedValueOnce(active).mockResolvedValue({ok:true})
    const hit = (await searchV2('두리')).hits![0]
    const input = {requestId:crypto.randomUUID(),kind:'visited',query:'두리',autoCategory:true,
        providerId:hit.providerId,name:hit.name,address:hit.address,roadAddress:hit.roadAddress,
        categoryHint:hit.categoryHint,token:hit.token,providerUrl:hit.providerUrl}
    expect((await runV2('register',input)).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register',{
        requestId:input.requestId,kind:'visited',autoCategory:true,
        providerId:'17', userName:'카카오맵 장소', userAddress:'미상', liveQuery:'두리',
    })
    expect((await runV2('register',{...input,category:'restaurant'})).error).toBe('invalid')
    expect((await runV2('register',{...input,query:'다른 곳'})).error).toBe('invalid')
    expect((await runV2('register',{...input,providerId:undefined})).error).toBe('invalid')
})
it('resolves only unconfirmed categories using a fresh match and no guess on a miss',async()=>{
    provider()
    const row={providerId:'17',liveQuery:'두리',category:null,autoCategory:true}
    call.mockResolvedValueOnce({ok:true,items:[{...row,id:'one'},{...row,id:'two',providerId:'99'}]})
    const result=await runV2('list')
    expect(result.items?.map(p=>p.category)).toEqual(['restaurant','pending'])
})
