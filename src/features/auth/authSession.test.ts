import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/middleware'
import { allowEmailLogin, getSiteUrl } from '@/lib/env'
import { GET } from '@/app/auth/callback/route'
import { normalizeInternalRedirectPath } from './routing'
import { signInWithEmail, signInWithProvider } from './actions'

const setCookie = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ set: setCookie }) }))
const auth = vi.hoisted(() => ({
    getUser: vi.fn(), exchangeCodeForSession: vi.fn(), signOut: vi.fn(),
    signInWithOAuth: vi.fn(), signInWithOtp: vi.fn(),
}))

vi.mock('@supabase/ssr', () => ({
    createServerClient: (_url: string, _key: string, config: {
        cookies: {setAll: (entries: {name:string;value:string}[]) => void}
    }) => ({
        auth: {
            getUser: async () => {
                const response = await auth.getUser()
                if (response.data.user) config.cookies.setAll([{ name: 'sb-test-auth-token', value: 'fresh' }])
                return response
            },
        },
    }),
}))
vi.mock('@/lib/supabase/server', () => ({
    createRouteHandlerSupabaseClient: async () => ({ auth }),
    createServerSupabaseClient: async () => ({ auth }),
}))

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost')
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'test')
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://journal.example/')
    vi.stubEnv('VERCEL_ENV', 'production')
})
afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetAllMocks()
})

const request = (path: string) => new NextRequest('http://localhost' + path, {
    headers: { cookie: 'sb-test-auth-token=old; unrelated=ok' },
})

describe('session and return routing', () => {
    it.each([
        [undefined, 'profile_image profile_nickname'],
        ['false', 'profile_image profile_nickname'],
        ['true', 'profile_image profile_nickname account_email'],
    ])('requests only configured Kakao permissions with email flag %s', async (flag, scopes) => {
        vi.stubEnv('KAKAO_REQUEST_ACCOUNT_EMAIL', flag)
        const form = new FormData()
        form.set('provider', 'kakao')
        auth.signInWithOAuth.mockResolvedValue({ data: { url: 'https://provider.example' } })
        await expect(signInWithProvider(form)).rejects.toThrow('NEXT_REDIRECT')
        expect(auth.signInWithOAuth.mock.calls[0][0].options.scopes).toBe(scopes)
    })
    it('preserves refreshed cookies on the redirect to profile resolution', async () => {
        auth.getUser.mockResolvedValue({ data: { user: { app_metadata: { provider:'google' } } } })
        const result = await updateSession(request('/login?next=/app/wish'))
        expect(result.headers.get('location')).toContain('/profile/setup?next=%2Fapp%2Fwish')
        expect(result.cookies.get('sb-test-auth-token')?.value).toBe('fresh')
    })
    it.each(['returned','thrown'])('clears stale cookies on %s auth failure', async kind => {
        const error = new Error('Invalid Refresh Token')
        if (kind === 'returned') auth.getUser.mockResolvedValue({ data:{user:null}, error })
        else auth.getUser.mockRejectedValue(error)
        const result = await updateSession(request('/couple/connect'))
        expect(result.cookies.get('sb-test-auth-token')?.maxAge).toBe(0)
        expect(result.cookies.has('unrelated')).toBe(false)
        expect(result.headers.get('location')).toContain('/login')
    })
    it.each(['//other.example','/\\other.example','/app/../login','/app/%2e%2e','/login','/api/photo', ['a']])('rejects unsafe next %s', next => {
        expect(normalizeInternalRedirectPath(next, '/app')).toBe('/app')
    })
    it('retains internal query parameters through the callback', async () => {
        auth.exchangeCodeForSession.mockResolvedValue({data:{session:{},user:{app_metadata:{provider:'kakao'}}}})
        const result = await GET(request('/auth/callback?code=ok&next=%2Fapp%2Fwish%3Fview%3Dlist'))
        expect(result.headers.get('location')).toBe('https://journal.example/profile/setup?next=%2Fapp%2Fwish%3Fview%3Dlist')
    })
    it.each(['error=denied','code=expired',''])('offers another login on %s', async query => {
        auth.exchangeCodeForSession.mockRejectedValue(new Error('expired'))
        const result = await GET(request('/auth/callback?' + query))
        expect(result.headers.get('location')).toContain('/login?authError=1')
    })
    it.each(['kakao','google','naver'])('uses HTTPS for %s OAuth and preserves next', async provider => {
        const form = new FormData()
        form.set('provider',provider)
        form.set('next','/app/wish')
        auth.signInWithOAuth.mockResolvedValue({data:{url:'https://provider.example'}})
        await expect(signInWithProvider(form)).rejects.toThrow('NEXT_REDIRECT')
        expect(auth.signInWithOAuth.mock.calls[0][0].options.redirectTo)
            .toBe('https://journal.example/auth/callback')
        if (provider !== 'kakao') {
            expect(setCookie).toHaveBeenCalledWith(expect.objectContaining({ value: '/app/wish' }))
        }
        vi.stubEnv('NEXT_PUBLIC_SITE_URL','http://127.0.0.1:3000')
        expect(getSiteUrl()).toBe('http://127.0.0.1:3000')
    })
    it('blocks email links on production even when the test flag is set', async () => {
        vi.stubEnv('DURIBUN_TEST_EMAIL_LOGIN','true')
        const form = new FormData()
        form.set('email','test@example.com')
        expect(allowEmailLogin()).toBe(false)
        await expect(signInWithEmail(form)).rejects.toThrow('NEXT_REDIRECT')
        expect(auth.signInWithOtp).not.toHaveBeenCalled()
        vi.stubEnv('VERCEL_ENV','preview')
        expect(allowEmailLogin()).toBe(true)
    })
})
