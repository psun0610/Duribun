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

const { call, download, remove, rpc, upload, lookup, session, catalog } = vi.hoisted(() => ({
    call: vi.fn(), download: vi.fn(), remove: vi.fn(), rpc: vi.fn(), upload: vi.fn(),
    lookup: vi.fn(), session: vi.fn(), catalog: vi.fn(),
}))
vi.mock('./catalog', () => ({ lookupLocation: lookup, searchCatalog: catalog }))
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
    call.mockResolvedValue({ ok: true, result: { ok: true } })
    expect((await uploadV2(data)).ok).toBe(true)
    expect(upload).not.toHaveBeenCalled()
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
    expect(hit).not.toHaveProperty('latitude')
    expect(hit).not.toHaveProperty('longitude')
    expect(isVerified({ ...hit, category: 'cafe' })).toBe(true)
    expect(isVerified({ ...hit, name: 'changed' })).toBe(false)
})

it('only persists the provider link, independently entered place and explicit pin', async () => {
    vi.stubEnv('KAKAO_REST_API_KEY', 'test')
    const hit = kakaoHit({
        id:'17', place_url:'https://place.map.kakao.com/17', place_name:'검색',
        address_name:'검색 주소', road_address_name:'도로명', category_name:'검색 카테고리',
        x:'127', y:'37',
    }, 'test')
    const fields = {
        requestId: crypto.randomUUID(), userName:'우리 별명', userAddress:'동네',
        category:'cafe', kind:'visited', date:null, pin:{latitude:35.16,longitude:129.06},
        memo:'메모',
    }
    call.mockResolvedValue({ok:true})
    expect((await runV2('register', { ...hit, ...fields, latitude:37, longitude:127 })).ok).toBe(true)
    expect(call).toHaveBeenCalledWith('register', {
        ...fields, providerId:hit?.providerId, providerUrl:hit?.providerUrl,
    })
    expect((await runV2('register', { ...hit, ...fields, providerId:'other' })).error).toBe('invalid')
    expect(call).toHaveBeenCalledOnce()
})

it('keeps manual entries independent of provider fields and supports pin removal', async () => {
    const fields = {
        requestId:crypto.randomUUID(), name:'동네 카페',address:'부산',category:'cafe',kind:'visited',
    }
    call.mockResolvedValue({ok:true})
    await runV2('register', { ...fields, latitude:37, longitude:127, roadAddress:'도로명' })
    expect(call.mock.calls[0][1]).toEqual(fields)
    const edit = {id:crypto.randomUUID(),requestId:crypto.randomUUID(),version:1,pin:null,date:null}
    await runV2('updatePlace',edit)
    expect(call).toHaveBeenLastCalledWith('updatePlace',edit)
})

const selected = () => {
    vi.stubEnv('KAKAO_REST_API_KEY', 'fixture')
    const hit = kakaoHit({
        id: '112', place_name: '검색 지점', address_name: '검색 지번', road_address_name: '검색 도로명',
        category_name: '검색 업종', place_url: 'https://place.map.kakao.com/112',
        get x(): string { throw new Error('provider coordinates must not be accessed') },
        get y(): string { throw new Error('provider coordinates must not be accessed') },
    }, 'fixture')
    if (!hit) throw new Error('missing hit')
    return hit
}

const pin = { latitude: 37.5, longitude: 127.1 }
const store = { ...pin, name: '공공 지점', address: '공공 도로명 10', source: 'store', category: 'restaurant' }
const register = () => ({
    ...selected(), requestId: crypto.randomUUID(), resolved: true, userName: store.name,
    userAddress: store.address, category: 'cafe', kind: 'candidate', pin,
})
const active = { ok: true, status: 'active' }

const suggestion = { ...store, name:'모아 서울점', address:'서울 종로구 세종로 2' }
const document = { id:'17', place_name:'모아서울점', road_address_name:'서울특별시 종로구 세종로 2' }

it('starts neither search without an active couple', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch',fetcher)
    vi.stubEnv('KAKAO_REST_API_KEY','fixture')
    session.mockReturnValueOnce(false)
    expect((await searchV2('모아')).error).toBe('unauthorized')
    call.mockResolvedValueOnce({ok:true,status:'locked'})
    expect((await searchV2('모아')).error).toBe('locked')
    expect(catalog).not.toHaveBeenCalled()
    expect(fetcher).not.toHaveBeenCalled()
})

it.each(['no_key','offline','rate_limit'])('keeps public suggestions on %s', async reason => {
    vi.stubEnv('KAKAO_REST_API_KEY',reason==='no_key' ? undefined : 'fixture')
    vi.stubGlobal('fetch',reason==='offline' ? vi.fn().mockRejectedValue(new Error()) :
        vi.fn().mockResolvedValue({ok:false,status:429}))
    call.mockResolvedValue(active)
    catalog.mockResolvedValue([suggestion])
    expect(await searchV2('  모아  ')).toEqual({ok:true,hits:[],matches:[],suggestions:[suggestion]})
    expect(catalog).toHaveBeenCalledWith('모아')
    expect(call.mock.calls).toEqual([['state']])
})

it('keeps the provider result on public lookup failure and the provider error if both fail', async () => {
    vi.stubEnv('KAKAO_REST_API_KEY','fixture')
    vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(Response.json({documents:[document]}))
        .mockResolvedValueOnce({ok:false,status:429}))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({ok:true,matches:[]}).mockResolvedValueOnce(active)
    catalog.mockRejectedValue(new Error())
    const result = await searchV2('모아')
    expect(result.hits?.map(hit=>hit.providerId)).toEqual(['17'])
    expect(result.suggestions).toEqual([])
    expect((await searchV2('모아')).error).toBe('rate_limit')
})

it('bounds the extra wait for a stalled catalog without delaying the provider request', async () => {
    vi.useFakeTimers()
    try {
        vi.stubEnv('KAKAO_REST_API_KEY','fixture')
        const fetcher = vi.fn().mockResolvedValue(Response.json({ documents:[document] }))
        vi.stubGlobal('fetch',fetcher)
        call.mockResolvedValueOnce(active).mockResolvedValueOnce({ok:true,matches:[]})
        catalog.mockReturnValue(new Promise(() => {}))
        const search = searchV2('모아')
        await vi.advanceTimersByTimeAsync(0)
        expect(fetcher).toHaveBeenCalledOnce()
        expect(catalog).toHaveBeenCalledOnce()
        await vi.advanceTimersByTimeAsync(2500)
        expect((await search).hits?.map(hit=>hit.providerId)).toEqual(['17'])
    } finally {
        vi.useRealTimers()
    }
})

it.each([true,false])('prefers an existing journal entry over a matching store only when saved=%s', async saved => {
    vi.stubEnv('KAKAO_REST_API_KEY','fixture')
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(Response.json({documents:[
        document, {...document,id:'18',road_address_name:'서울 종로구 세종로 2-1'},
        {...document,id:'19',place_name:'모아 강남점'},
    ]})))
    call.mockResolvedValueOnce(active).mockResolvedValueOnce({ok:true,matches:saved ? [{providerId:'17'}] : []})
    catalog.mockResolvedValue([suggestion,suggestion])
    const result = await searchV2('모아')
    expect(result.hits?.map(hit=>hit.providerId)).toEqual(saved ? ['17','18','19'] : ['18','19'])
    expect(result.suggestions).toEqual(saved ? [] : [suggestion])
    expect(call.mock.calls).toEqual([['state'],['match',{providerIds:['17','18','19']}]])
})

it('checks the session, couple and search signature before looking up addresses', async () => {
    session.mockReturnValueOnce(false)
    expect((await locateV2(selected())).error).toBe('unauthorized')
    call.mockResolvedValueOnce({ ok: true, status: 'locked' }).mockResolvedValue(active)
    expect((await locateV2({ address: store.address })).error).toBe('locked')
    expect((await locateV2({ ...selected(), roadAddress: '변경' })).error).toBe('invalid')
    expect((await runV2('register', { ...register(), token: 'changed' })).error).toBe('invalid')
    expect(lookup).not.toHaveBeenCalled()
})

it('rechecks the independent store and strips search metadata from writes and retries', async () => {
    const record = register()
    lookup.mockResolvedValue({ ok: true, location: store })
    call.mockResolvedValueOnce(active).mockResolvedValueOnce(active)
        .mockResolvedValueOnce({ok:false,error:'unavailable'}).mockResolvedValueOnce({ok:true,result:{ok:true}})
    expect((await locateV2(selected())).location).toEqual(store)
    const result = await runV2('register', { ...record, query: '일시 검색어', pin: { ...pin, token: 'discard' } })
    expect(result.ok).toBe(true)
    expect(lookup).toHaveBeenCalledTimes(2)
    expect(call.mock.calls).toEqual([
        ['state'], ['state'], ['register', {
            requestId: record.requestId, providerId: record.providerId, providerUrl: record.providerUrl,
            userName: store.name, userAddress: store.address, category: 'cafe', kind: 'candidate', pin,
        }], ['receipt', { requestId: record.requestId }],
    ])
    await runV2('receipt', record)
    expect(call).toHaveBeenLastCalledWith('receipt', {requestId:record.requestId})
})

it('refuses mismatched store data, legacy copies and unconfirmed catalog responses', async () => {
    const record = register()
    call.mockResolvedValue(active)
    lookup.mockResolvedValueOnce({ ok: false, error: 'rate_limit' })
        .mockResolvedValue({ ok:true, location:store })
    expect((await runV2('register',record)).error).toBe('rate_limit')
    for (const patch of [
        {userName:record.name}, {userAddress:record.address}, {pin:{...pin,longitude:126}},
        {resolved:undefined,userName:record.name}, {resolved:undefined,userAddress:record.roadAddress},
    ]) {
        expect((await runV2('register',{...record,...patch})).error).toBe('invalid')
    }
    expect(call.mock.calls.every(([action])=>action==='state')).toBe(true)
})

it('keeps a manual title and accepts only the checked road address and its pin', async () => {
    const fields = {requestId:crypto.randomUUID(), name:'직접 입력',address:store.address,
        category:'activity',kind:'visited',date:null,pin}
    call.mockResolvedValue(active)
    lookup.mockResolvedValue({ok:true,location:{...store,source:'address'}})
    expect((await runV2('register',{...fields,resolved:true,address:'다른 주소'})).error).toBe('invalid')
    expect((await runV2('register',{...fields,resolved:true})).ok).toBe(true)
    expect(lookup).toHaveBeenLastCalledWith({address:fields.address,name:fields.name})
    expect(call).toHaveBeenLastCalledWith('register',fields)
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
