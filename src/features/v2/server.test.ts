import sharp from 'sharp'
import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { GET as cleanup } from '@/app/api/cron/couple-cleanup/route'
import { GET as photo } from '@/app/api/photo/route'
import { convertPhoto, safePath } from './image'
import { photoRequestId } from './photoRequest'
import { maxPhotoBytes, partBytes, type Place } from './types'
import { addressesV2, reverseV2, locateV2, runV2, searchV2, uploadPart } from './actions'
import { prepareLookups, resolveLookups } from './live'
import { journalCaller } from './gateway'
import { uploadV2 } from './upload'
import { kakaoHit, isVerified } from './kakao'

const { call, download, remove, rpc, upload, session, actor } = vi.hoisted(() => ({
    call: vi.fn(), download: vi.fn(), remove: vi.fn(), rpc: vi.fn(), upload: vi.fn(),
    session: vi.fn(), actor: crypto.randomUUID(),
}))
vi.mock('./gateway', async importOriginal => ({
    ...await importOriginal<typeof import('./gateway')>(),
    gateway: async () => session() === false ? null : { uid: actor, call },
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

const travelItems = ['backpack', 'camera', 'trailPack', 'filmCamera', 'starPack', 'peachCamera', 'sunglasses'] as const

it.each(travelItems)('restores %s from a shared wardrobe snapshot', async item => {
    const read = journalCaller({ rpc } as unknown as Parameters<typeof journalCaller>[0])
    rpc.mockResolvedValueOnce({
        data: { ok: true, growth: { item: 'none', roomItem: item, xp: 0, gifts: [], reaction: 'spin' } },
        error: null,
    })
    expect((await read('state')).growth).toEqual({ item, xp: 0, gifts: [], reaction: 'spin' })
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
        ['equip', { coupleId, revision: 2, outfitVersion: 0, item: 'whiskers', pose: 'wave', reaction: 'heart' }],
        ...travelItems.map(item => ['equip', {
            coupleId, revision: 3, outfitVersion: 1, item, pose: 'none', reaction: 'spin',
        }] as const),
        ['snack', { coupleId, revision: 3, date: 20000, kind: 'cookie' }],
        ['snack', { coupleId, revision: 4, date: 20000, kind: 'milk' }],
        ['snack', { coupleId, revision: 5, date: 20000, kind: 'gift', item: 'pudding' }],
        ['snack', { coupleId, revision: 6, date: 20000, kind: 'play', roundId: crypto.randomUUID() }],
        ['snack', { coupleId, revision: 7, date: 20000, kind: 'catch', roundId: crypto.randomUUID(), combo: 10 }],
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

it('forwards only supported room activities and never accepts ad grants or supplied XP', async () => {
    const input = { coupleId: crypto.randomUUID(), requestId: crypto.randomUUID(), revision: 0, date: 20000, kind: 'cookie' }
    for (const patch of [
        { date: undefined }, { date: 'today' }, { date: -1 }, { kind: undefined }, { kind: 'special' },
        { kind: 'gift', item: 'tiara' }, { kind: 'play', roundId: 'x' },
        ...travelItems.map(item => ({ kind: 'gift', item })),
        { kind: 'catch', combo: 5 }, { kind: 'catch', combo: 9, roundId: crypto.randomUUID() },
    ]) expect((await runV2('snack', { ...input, ...patch })).error).toBe('invalid')
    expect(call).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ ok: true, revision: 1 })
    await runV2('snack', { ...input, xp: 999, actor: 'other', earned: true })
    expect(call.mock.calls).toEqual([['snack', input]])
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

it('validates a photo permutation and sends only IDs and version, never ownership or visibility', async () => {
    const a = crypto.randomUUID(), b = crypto.randomUUID()
    const input = { requestId: crypto.randomUUID(), id: crypto.randomUUID(), photoIds: [b, a], version: 2 }
    for (const patch of [
        {requestId:undefined}, {id:'bad'}, {version:0}, {version:'2'}, {version:1.5}, {version:2147483648},
        ...[null, [], a, [a,a], [null,b], ['path',b], [{id:a},b]].map(photoIds => ({photoIds})),
    ]) expect((await runV2('orderPhotos',{...input,...patch})).error).toBe('invalid')
    session.mockReturnValueOnce(false)
    expect((await runV2('orderPhotos',input)).error).toBe('unauthorized')
    expect(call).not.toHaveBeenCalled()
    const saved = {ok:true,id:input.id,kind:'visited'}
    call.mockResolvedValueOnce({ok:false,error:'unavailable'}).mockResolvedValueOnce({ok:true,result:saved})
    expect(await runV2('orderPhotos',{...input,cover:true,mine:true,shareIncluded:true})).toEqual(saved)
    expect(call.mock.calls).toEqual([['orderPhotos',input],['receipt',{requestId:input.requestId}]])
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

const original = () => 'v2/' + actor + '/' + photoRequestId() + '.webp'
const thumbnail = (path: string) => 'thumbs-384/' + path
const getPhoto = (path: string, thumb = true) => photo(new Request(
    'https://example.org/api/photo?path=' + encodeURIComponent(path) + (thumb ? '&thumb=1' : '')
))
const stored = (bytes: Buffer) => ({data:new Blob([new Uint8Array(bytes)]),error:null})

it('uses only the small private object and checks its original permission on both sides of a hit', async () => {
    const path = original()
    const bytes = await image().resize(50).webp().toBuffer()
    call.mockResolvedValue({ok:true})
    download.mockResolvedValue(stored(bytes))
    expect((await getPhoto(thumbnail(path), false)).status).toBe(404)
    expect(download).not.toHaveBeenCalled()
    const response = await getPhoto(path)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(Buffer.from(await response.arrayBuffer())).toEqual(bytes)
    expect(call.mock.calls).toEqual([['photo',{path}],['photo',{path}]])
    expect(download.mock.calls.map(([key]) => key)).toEqual([thumbnail(path)])
    call.mockResolvedValueOnce({ok:false})
    expect((await getPhoto(path)).status).toBe(404)
    expect(download).toHaveBeenCalledOnce()
    call.mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({ok:false})
    const locked = await getPhoto(path)
    expect(locked.status).toBe(404)
    expect(await locked.text()).toBe('')
    expect(download).toHaveBeenCalledTimes(2)
})

it('falls back to the private original on missing, unreadable or invalid thumbnails without writing old files', async () => {
    call.mockResolvedValue({ok:true})
    const path = original()
    const bytes = await image().webp().toBuffer()
    const fallback = await convertPhoto(bytes,true)
    download.mockResolvedValue(stored(bytes))
    for (const error of ['missing','unreadable','broken']) {
        if (error === 'missing') download.mockResolvedValueOnce({data:null,error:{}})
        if (error === 'unreadable') download.mockRejectedValueOnce(Error('read'))
        if (error === 'broken') download.mockResolvedValueOnce(stored(bytes.subarray(0,32)))
        const response = await getPhoto(path)
        expect(Buffer.from(await response.arrayBuffer())).toEqual(fallback)
        expect(download.mock.calls.slice(-2).map(([key]) => key)).toEqual([thumbnail(path),path])
    }
    download.mockClear()
    expect(Buffer.from(await (await getPhoto(path,false)).arrayBuffer())).toEqual(bytes)
    const legacy = await getPhoto('legacy/photo.jpg')
    expect(Buffer.from(await legacy.arrayBuffer())).toEqual(fallback)
    expect(download.mock.calls.map(([key]) => key)).toEqual([path,'legacy/photo.jpg'])
    expect(upload).not.toHaveBeenCalled()
})

it('checks receipts before retrying uploads, rejects forged chunk counts', async () => {
    const data = new FormData()
    data.set('requestId', photoRequestId())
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
    data.set('requestId', photoRequestId())
    data.set('id', crypto.randomUUID())
    data.set('file', new File([new Uint8Array(await image().jpeg().toBuffer())], 'photo.jpg'))
    call.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: false, error: 'locked' })
    expect((await uploadV2(data)).error).toBe('locked')
    expect(upload).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: true })
        .mockResolvedValueOnce({ ok: false, error: 'photo_limit' })
    upload.mockResolvedValue({ error: null })
    expect((await uploadV2(data)).error).toBe('photo_limit')
    expect(upload).toHaveBeenCalledTimes(2)
    expect(call.mock.calls.map(args => args[0])).toEqual([
        'receipt','stagePhoto','receipt','stagePhoto','addPhoto',
    ])
    expect(remove).not.toHaveBeenCalled()
})

it('serves an existing v2 thumbnail in one Storage request', async () => {
    const path = 'v2/' + actor + '/' + crypto.randomUUID() + '.webp'
    call.mockResolvedValue({ok:true})
    download.mockResolvedValue(stored(await image().webp().toBuffer()))
    expect((await getPhoto(path)).status).toBe(200)
    expect(download.mock.calls).toEqual([[path]])
})

it('sends only a valid capture day with the final link of a chunked, re-encoded upload', async () => {
    const data = new FormData()
    const requestId = photoRequestId(), id = crypto.randomUUID()
    const path = 'v2/' + actor + '/' + requestId + '.webp'
    const jpeg = await image().jpeg().withMetadata({orientation:6}).toBuffer()
    const first = new File([new Uint8Array(jpeg),new Uint8Array(partBytes - jpeg.length)],'first')
    data.set('id',id)
    data.set('requestId',requestId)
    data.set('file',new File([first,'x'],'camera.jpg'))
    data.set('gps','ignored')
    for (const value of ['0000-01-01','9999-12-31','2023-02-29','2020-01-01T12:00:00Z','2024-2-9','']) {
        data.set('capturedOn',value)
        expect((await uploadV2(data)).error).toBe('invalid_photo')
    }
    expect(call).not.toHaveBeenCalled()
    expect(upload).not.toHaveBeenCalled()
    data.set('capturedOn','2024-02-29')
    call.mockResolvedValue({ok:true})
    upload.mockResolvedValue({error:null})
    download.mockResolvedValue({data:first,error:null})
    expect(await uploadV2(data)).toEqual({ok:true})
    expect(call.mock.calls.filter(([action]) => action === 'stagePhoto')).toEqual(
        Array(2).fill(['stagePhoto',{id,path,requestId,parts:1}]))
    expect(call).toHaveBeenLastCalledWith('addPhoto',{id,path,requestId,capturedOn:'2024-02-29'})
    expect((await sharp(upload.mock.calls[1][1]).metadata()).exif).toBeUndefined()
})

async function stagedPhoto() {
    const data = new FormData()
    const requestId = photoRequestId()
    const id = crypto.randomUUID()
    const path = 'v2/' + actor + '/' + requestId + '.webp'
    const jpeg = await image().jpeg().withMetadata({orientation:6}).toBuffer()
    data.set('id',id)
    data.set('requestId',requestId)
    data.set('file',new File([new Uint8Array(jpeg)], 'image.jpg'))
    const linked = {ok:true, photoId:crypto.randomUUID()}
    call.mockResolvedValueOnce({ok:true}).mockResolvedValueOnce({ok:true}).mockResolvedValueOnce(linked)
    expect(await uploadV2(data)).toEqual(linked)
    expect(call).toHaveBeenLastCalledWith('addPhoto',{id,path,requestId})
    return path
}

it('prepares a 384px EXIF-free derivative during staging and never registers it as another photo', async () => {
    upload.mockResolvedValue({error:null})
    const path = await stagedPhoto()
    expect(upload.mock.calls.map(([key]) => key)).toEqual([path,thumbnail(path)])
    expect(upload.mock.calls[1][2]).toEqual({contentType:'image/webp',cacheControl:'0',upsert:false})
    expect(upload.mock.invocationCallOrder[1]).toBeLessThan(call.mock.invocationCallOrder[2])
    const preview = upload.mock.calls[1][1]
    const info = await sharp(preview).metadata()
    expect(info).toMatchObject({format:'webp',width:192,height:384})
    expect(info.exif).toBeUndefined()
    expect(preview).toEqual(await convertPhoto(upload.mock.calls[0][1],true))
    expect(call).toHaveBeenCalledTimes(3)
})

it('never associates retried bytes with an already stored original and tolerates preview failures', async () => {
    upload.mockResolvedValueOnce({error:{message:'duplicate'}})
    const path = await stagedPhoto()
    expect(upload.mock.calls.map(([key]) => key)).toEqual([path])
    upload.mockResolvedValueOnce({error:null}).mockRejectedValueOnce(Error('storage'))
    await stagedPhoto()
    upload.mockResolvedValueOnce({error:null}).mockResolvedValueOnce({error:{}})
    await stagedPhoto()
    expect(upload).toHaveBeenCalledTimes(5)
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

it('stores the selected region, independent title and visit time without the signed provider fields', async () => {
    const fetcher = provider()
    call.mockResolvedValue(active)
    const fields = {requestId:crypto.randomUUID(),kind:'visited',memo:'기억',date:'2024-02-29',visitTime:'23:59',
        userRegionCode:'서울',userPlaceName:'둘이서 처음 간 카페'}
    const query = '두리 합정점'
    const hit = (await searchV2(query)).hits![0]
    const input = {...hit,...fields,query,category:'pending'}
    for (const patch of [
        {userRegionCode:'부산'},{userPlaceName:' 앞 공백'},{userPlaceName:undefined},
        {visitTime:'05:65'},{visitTime:'1:00'},{visitTime:'24:00'},{visitTime:'12:10:00'},
        {kind:'candidate'},{userRegionCode:'기타'},{userPlaceName:'  '},{category:'other'},
        {autoCategory:true},{query:'서울 두리식당'},{query:'가'.repeat(81)},{query:''},
        {providerId:'21'},{roadAddress:'서울 예시길 5'},
        {address:'서울 예시동 1'},{pin:{latitude:37,longitude:127}},
    ]) expect(await runV2('register',{...input,...patch})).toMatchObject({ok:false,error:'invalid'})
    expect(call.mock.calls.filter(([action])=>action==='register')).toHaveLength(0)

    for (const category of ['cafe','pending']) {
        expect((await runV2('register',{...input,category})).ok).toBe(true)
        expect(call).toHaveBeenLastCalledWith('register',{...fields,category,providerId:'17',liveQuery:query})
    }
    const signed = {providerId:hit.providerId,name:hit.name,address:hit.address,roadAddress:hit.roadAddress,
        categoryHint:hit.categoryHint,providerUrl:hit.providerUrl,token:hit.token}
    expect((await runV2('register',{...signed,...fields,query,autoCategory:true})).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register',{...fields,autoCategory:true,providerId:'17',liveQuery:query})
    expect(fetcher).toHaveBeenCalledTimes(1)

    // Even a valid signed result from a broad keyword query cannot cross the selected boundary.
    const elsewhere = '부산 두리'
    const mismatch = (await searchV2(elsewhere)).hits![0]
    expect((await runV2('register',{...mismatch,...fields,userRegionCode:'부산',query:elsewhere,category:'cafe'})).error)
        .toBe('invalid')
})

it('accepts only a region-only manual record without geocoding and rechecks exact typed addresses', async () => {
    const fetcher = provider([{address_name:store.address_name,road_address:{address_name:store.road_address_name},x:'127',y:'37'}])
    call.mockResolvedValue(active)
    const fields = {requestId:crypto.randomUUID(),userPlaceName:'우리 장소',userRegionCode:'서울',
        category:'pending',kind:'visited',date:null,visitTime:'00:00',memo:''}
    const input = {...fields,name:fields.userPlaceName,address:'서울',resolved:false}
    for (const patch of [
        {name:'다른 장소'},{address:'인천'},{address:'서울 중구 예시길 2'},
        {address:'부산 중구 예시길 2',resolved:true},{userRegionCode:'임의',address:'임의'},
        {userPlaceName:'가'.repeat(81),name:'가'.repeat(81)},{memo:'가'.repeat(201)},
        {resolved:undefined},{resolved:'false'},{token:'discard'},{pin:{latitude:37,longitude:127}},
    ]) expect((await runV2('register',{...input,...patch})).error).toBe('invalid')
    expect(call).not.toHaveBeenCalled()
    expect((await runV2('register',input)).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register',{...fields,address:'서울'})
    expect(fetcher).not.toHaveBeenCalled()

    const address = '서울특별시 중구 예시길 2'
    expect((await runV2('register',{...input,address,resolved:true})).ok).toBe(true)
    expect(call).toHaveBeenLastCalledWith('register',{...fields,address,liveQuery:address})
    expect(fetcher).toHaveBeenCalledOnce()
    expect((await runV2('register',{...input,address:'서울 중구 예시길 20',resolved:true})).error).toBe('not_found')
})

it('keeps authored fields on hits, misses and region changes, using liveName only for the same branch', async () => {
    const fetcher = provider()
    const known = crypto.randomUUID()
    const entry = {userPlaceName:'내 제목',userRegionCode:'서울',visitTime:'13:01',liveQuery:'서울 내 제목',
        providerId:'17',category:null,autoCategory:true}
    const rows = [{...entry,id:crypto.randomUUID()},{...entry,id:crypto.randomUUID(),categoryDeferred:true},{...entry,id:crypto.randomUUID(),providerId:'88'}]
    call.mockResolvedValueOnce({ok:true,items:[...structuredClone(rows),{...entry,id:known}]})
    const result = await runV2('list',{},[known])
    expect(result.items?.map(row=>row.live)).toEqual(['loading','loading','loading',undefined])
    expect(result.items?.every(row=>row.name==='내 제목' && row.region==='서울')).toBe(true)
    expect(fetcher).not.toHaveBeenCalled()
    const resolved = []
    for (const row of rows) {
        call.mockResolvedValueOnce({ok:true,place:row})
        resolved.push((await runV2('detail',{id:row.id,location:true})).place)
    }
    expect(resolved).toMatchObject([
        {name:'내 제목',region:'서울',liveName:store.place_name,live:'found',category:'restaurant',visitTime:'13:01'},
        {name:'내 제목',region:'서울',liveName:store.place_name,live:'found',category:'pending'},
        {name:'내 제목',region:'서울',live:'missing',category:'pending'},
    ])
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(JSON.stringify([result,resolved])).not.toContain('liveQuery')
    provider([{...store,address_name:'부산 중구 예시동 1',road_address_name:'부산 중구 예시길 2'}])
    const id = crypto.randomUUID()
    call.mockResolvedValueOnce({ok:true,place:{...entry,id}})
    const moved = (await runV2('detail',{id,location:true})).place
    expect(moved).toMatchObject({name:'내 제목',region:'서울',live:'missing'})
    expect(moved?.liveName).toBeUndefined()
    expect(moved?.latitude).toBeUndefined()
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

it('keeps older list and detail reads local and checks the requested map ID',async()=>{
    const fetcher = provider([{...store,id:'32',place_name:'다른 지점'},store])
    const id = crypto.randomUUID()
    const entry = {id,providerId:'17',liveQuery:'두리',category:'activity',name:'카카오맵 장소'}
    call.mockResolvedValueOnce({ok:true,items:[{...entry},{...entry,id:crypto.randomUUID(),providerId:'33'}]})
    const result = await runV2('list',{location:true})
    expect(result.items?.map(row=>row.live)).toEqual(['loading','loading'])
    expect(JSON.stringify(result)).not.toMatch(/liveQuery|두리/)
    call.mockResolvedValueOnce({ok:true,place:{...entry}})
    expect((await runV2('detail',{id})).place).toMatchObject({name:entry.name,live:'loading'})
    call.mockResolvedValueOnce({ok:true,place:{...entry,id:crypto.randomUUID()}})
    expect((await runV2('detail',{id,location:true})).error).toBe('conflict')
    expect((await runV2('detail',{id,location:'true'})).error).toBe('invalid')
    expect(fetcher).not.toHaveBeenCalled()
    call.mockResolvedValueOnce({ok:true,place:{...entry}})
    expect((await runV2('detail',{id,location:true})).place).toMatchObject({
        name:entry.name,liveName:store.place_name,address:store.road_address_name,
        category:'activity',live:'found',region:'서울',longitude:127})
    expect(call).toHaveBeenLastCalledWith('detail',{id})
    call.mockResolvedValueOnce({ok:true,place:{...entry}})
    fetcher.mockResolvedValueOnce(new Response('',{status:429}))
    expect((await runV2('detail',{id,location:true})).place).toMatchObject({live:'missing',name:entry.name})
    expect(fetcher).toHaveBeenCalledTimes(2)
})

async function resolvePins(rows: Partial<Place>[]) {
    const pins = rows as Place[]
    await resolveLookups(prepareLookups(pins,new Set()))
    return pins
}

it('continues a shared live query only for missing IDs and keeps earlier matches', async () => {
    const fetcher = provider()
        .mockResolvedValueOnce(keywordPage([store]))
        .mockResolvedValueOnce(keywordPage([
            { ...store, place_name:'중복' },
            { ...store, id:'21', place_name:'두리 분점', x:'128' },
        ]))
    const items = ['17','21'].map(providerId => ({ id:crypto.randomUUID(), providerId, liveQuery:'두리' }))
    const result = await resolvePins(items)
    expect(result).toMatchObject([
        { liveName:store.place_name, live:'found', longitude:127 },
        { liveName:'두리 분점', live:'found', longitude:128 },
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
    const id = crypto.randomUUID()
    call.mockResolvedValueOnce({ ok:true, place:{ id, providerId:'17', liveQuery:'두리' } })
    expect((await runV2('detail',{id,location:true})).place).toMatchObject({ live:'found', liveName:store.place_name, longitude:127 })
    expect(fetcher.mock.calls.map(([url]) => url.searchParams.get('page'))).toEqual(['3','1','2','3'])
})

it('bounds a full list of unresolved live queries and prioritizes first pages', async () => {
    const fetcher = provider().mockImplementation(async () => keywordPage([store]))
    const items = Array.from({ length:20 }, (_, index) => ({
        id:crypto.randomUUID(), providerId:'99', liveQuery:'두리 ' + index,
    }))
    const result = await resolvePins(items)
    expect(result.every(place => place.live === 'missing')).toBe(true)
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
    expect(await resolvePins(items)).toMatchObject([{ live:'found' }, { live:'missing' }])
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

it('cleans derivatives first and only acknowledges queued originals, legacy objects and parts', async () => {
    vi.stubEnv('CRON_SECRET','test')
    const request = new NextRequest('https://example.org',{headers:{Authorization:'Bearer test'}})
    const paths = [original(),original(),original() + '.0','legacy/old.jpg']
    const thumbnails = paths.slice(0,2).map(thumbnail)
    const pending = {data:{paths,overdue:0}}
    rpc.mockResolvedValueOnce(pending).mockResolvedValueOnce(pending).mockResolvedValueOnce(pending)
       .mockResolvedValueOnce({data:{paths:[],overdue:0}})
    remove.mockResolvedValueOnce({error:{}}).mockResolvedValueOnce({error:null})
        .mockResolvedValueOnce({error:{}}).mockResolvedValue({error:null})
    const log = vi.spyOn(console,'error').mockImplementation(() => {})
    try {
        expect((await cleanup(request)).status).toBe(500)
        expect(remove.mock.calls).toEqual([[thumbnails]])
        expect((await cleanup(request)).status).toBe(500)
        expect(remove.mock.calls.slice(-2)).toEqual([[thumbnails],[paths]])
        expect((await cleanup(request)).status).toBe(200)
        expect(remove.mock.calls.slice(-2)).toEqual([[thumbnails],[paths]])
        expect(rpc.mock.calls.map(([,input]) => input.p_removed)).toEqual([[],[],[],paths])
    } finally {
        log.mockRestore()
    }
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
    expect(result.items?.map(p=>p.category)).toEqual(['pending','pending'])
    const pins = await resolvePins([{...row,category:'pending',id:'one'},{...row,category:'pending',id:'two',providerId:'99'}])
    expect(pins.map(p=>p.category)).toEqual(['restaurant','pending'])
})

it('limits manual searches to active couples and the chosen region',async()=>{
    const fetcher=provider()
    call.mockResolvedValue({ok:true,status:'waiting'})
    expect((await addressesV2('서울 중구','서울')).error).toBe('locked')
    expect((await reverseV2({latitude:37,longitude:127})).error).toBe('locked')
    expect((await addressesV2('서울 중구','경기')).error).toBe('invalid')
    call.mockResolvedValue(active)
    expect((await reverseV2({latitude:NaN,longitude:127})).error).toBe('invalid')
    expect(fetcher).not.toHaveBeenCalled()
})

it('shows distinct addresses and keeps street-only results for pin adjustment',async()=>{
    call.mockResolvedValue(active)
    const fetcher=provider([{...store,road_address_name:'서울 중구 예시길',address_type:'ROAD'},store,store,
        {...store,road_address_name:'부산 남구 예시길 2'}])
    const result=await addressesV2('서울 예시길','서울')
    expect(result.addresses?.map(r=>[r.address,r.precise])).toEqual([['서울 중구 예시길 2',true],['서울 중구 예시길',false]])
    expect(new URL(fetcher.mock.calls[0][0]).searchParams.get('analyze_type')).toBe('similar')
    expect(fetcher).toHaveBeenCalledTimes(1)
})

it('uses a keyword fallback only on empty results and prefers road over lot for a pin',async()=>{
    call.mockResolvedValue(active)
    const fetcher=provider([store])
    fetcher.mockResolvedValueOnce(Response.json({documents:[]}))
    const list=await addressesV2('서울 두리식당','서울')
    expect(list.addresses?.[0]).toMatchObject({address:store.road_address_name,subtitle:store.place_name})
    expect(fetcher).toHaveBeenCalledTimes(2)
    const pin={latitude:37.541,longitude:126.98}
    for(const road of [store.road_address_name,null]){
        fetcher.mockResolvedValueOnce(Response.json({documents:[{road_address:road && {address_name:road},address:{address_name:store.address_name}}]}))
        expect((await reverseV2(pin)).location).toMatchObject({...pin,address:road || store.address_name})
    }
    const url=new URL(fetcher.mock.calls[2][0])
    expect(url.searchParams.get('x')).toBe('126.98')
    expect(url.searchParams.get('y')).toBe('37.541')
    fetcher.mockResolvedValueOnce(Response.json({documents:[]}))
    expect((await reverseV2(pin)).error).toBe('not_found')
})
