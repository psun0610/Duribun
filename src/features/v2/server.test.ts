import sharp from 'sharp'
import { NextRequest } from 'next/server'
import { afterEach, expect, it, vi } from 'vitest'
import { GET as cleanup } from '@/app/api/cron/couple-cleanup/route'
import { GET as photo } from '@/app/api/photo/route'
import { convertPhoto, safePath } from './image'
import { maxPhotoBytes, partBytes } from './types'
import { runV2, searchV2, uploadPart } from './actions'
import { uploadV2 } from './upload'
import { kakaoHit, isVerified } from './kakao'

const { call, download, remove, rpc, upload } = vi.hoisted(() => ({
    call: vi.fn(), download: vi.fn(), remove: vi.fn(), rpc: vi.fn(), upload: vi.fn(),
}))
vi.mock('./gateway', async importOriginal => ({
    ...await importOriginal<typeof import('./gateway')>(),
    gateway: async () => ({ uid: 'user', call }),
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
