import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createRecoveryClient } from './recovery'

const jar = vi.hoisted(() => ({ getAll: vi.fn(), set: vi.fn() }))
const client = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => jar }))
vi.mock('@supabase/ssr', () => ({ createServerClient: client }))

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.test')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://db.example.test')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'fixture')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'fixture-only')
    vi.useFakeTimers()
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.resetAllMocks()
})

it('isolates recovery cookies and rejects copied, modified and expired values', async () => {
    await createRecoveryClient()
    const { cookies, cookieOptions } = client.mock.calls[0][2]
    const name = cookieOptions.name + '-code-verifier'
    const value = 'fixture.verifier'
    cookies.setAll([{ name, value, options: {} }])
    const signed = jar.set.mock.calls[0][1]
    expect(jar.set).toHaveBeenCalledWith(name, signed, expect.objectContaining({
        httpOnly: true, secure: true, sameSite: 'lax', maxAge: 900,
    }))
    jar.getAll.mockReturnValue([
        { name, value: signed },
        { name: 'sb-test-auth-token', value: signed },
        { name: cookieOptions.name, value: signed },
        { name, value: signed + 'x' },
    ])
    expect(cookies.getAll()).toEqual([{ name, value }])
    vi.advanceTimersByTime(900_000)
    expect(cookies.getAll()).toEqual([])
    cookies.setAll([{ name, value: '', options: {} }])
    expect(jar.set).toHaveBeenLastCalledWith(name, '', expect.objectContaining({ maxAge: 0 }))
})
