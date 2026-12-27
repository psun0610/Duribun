import { expect, it, vi } from 'vitest'
import { GET } from '@/app/api/photo/route'
import { photoRequestId } from './photoRequest'

const { load, download, call } = vi.hoisted(() => ({
    load: vi.fn(), download: vi.fn(), call: vi.fn(),
}))
vi.mock('sharp', async original => {
    load()
    return original()
})
vi.mock('./gateway', async original => ({
    ...await original<typeof import('./gateway')>(),
    gateway: async () => ({ call }),
}))
vi.mock('@/lib/supabase/admin', () => ({
    createAdminSupabaseClient: () => ({ storage: { from: () => ({ download }) } }),
}))

it('defers sharp until an authorized download requires conversion, then overlaps the two', async () => {
    const path = 'v2/' + crypto.randomUUID() + '/' + photoRequestId() + '.webp'
    const read = (thumb: boolean) => GET(new Request(
        'https://example.org/api/photo?path=' + encodeURIComponent(path) + (thumb ? '&thumb=1' : '')
    ))
    const bytes = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64')
    const stored = { data: new Blob([new Uint8Array(bytes)]), error: null }
    call.mockResolvedValueOnce({ ok: false }).mockResolvedValue({ ok: true })
    download.mockResolvedValue(stored)
    expect((await read(true)).status).toBe(404)
    expect(download).not.toHaveBeenCalled()
    expect((await read(true)).status).toBe(200)
    expect((await read(false)).status).toBe(200)
    expect(load).not.toHaveBeenCalled()

    let finish!: () => void
    const pending = new Promise(resolve => { finish = () => resolve(stored) })
    download.mockResolvedValueOnce({ data: null, error: {} }).mockReturnValueOnce(pending)
    const fallback = read(true)
    await vi.waitFor(() => {
        expect(download).toHaveBeenLastCalledWith(path)
        expect(download).toHaveBeenCalledTimes(4)
        expect(load).toHaveBeenCalledOnce()
    })
    finish()
    expect((await fallback).status).toBe(200)
})
