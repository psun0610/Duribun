import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

import { updateSession } from '@/lib/supabase/middleware'
import { allowEmailLogin, getSiteUrl } from '@/lib/env'
import { GET } from '@/app/auth/callback/route'
import { normalizeInternalRedirectPath, profilePath } from './routing'
import { signInWithEmail, signInWithProvider } from './actions'
import { submitEmail } from './emailActions'

const setCookie = vi.hoisted(() => vi.fn())
vi.mock('next/headers', () => ({ cookies: async () => ({ set: setCookie }) }))
const auth = vi.hoisted(() => ({
    getUser: vi.fn(), exchangeCodeForSession: vi.fn(), signOut: vi.fn(),
    signInWithOAuth: vi.fn(), signInWithOtp: vi.fn(), signInWithPassword: vi.fn(),
    signUp: vi.fn(), resend: vi.fn(),
}))
const recovery = vi.hoisted(() => ({
    resetPasswordForEmail: vi.fn(), exchangeCodeForSession: vi.fn(), signOut: vi.fn(),
    getUser: vi.fn(), updateUser: vi.fn(),
}))
vi.mock('./recovery', () => ({ createRecoveryClient: async () => ({ auth: recovery }) }))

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
    it.each(['returned','thrown'])('preserves the session on %s network failure', async kind => {
        const error = Object.assign(new Error('fetch failed'),{status:503})
        if (kind==='returned') auth.getUser.mockResolvedValue({data:{user:null},error})
        else auth.getUser.mockRejectedValue(error)
        const result=await updateSession(request('/app'))
        expect(result.status).toBe(503)
        expect(result.headers.has('location')).toBe(false)
        expect(result.headers.has('set-cookie')).toBe(false)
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
        vi.stubEnv('DURIBUN_NAVER_LOGIN', 'true')
        vi.stubEnv('DURIBUN_GOOGLE_LOGIN', 'true')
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
    it.each(['naver', 'google'])('rejects disabled %s before contacting the provider', async provider => {
        vi.stubEnv('DURIBUN_NAVER_LOGIN', 'false')
        vi.stubEnv('DURIBUN_GOOGLE_LOGIN', 'false')
        const form = new FormData()
        form.set('provider', provider)
        await expect(signInWithProvider(form)).rejects.toThrow('NEXT_REDIRECT')
        expect(auth.signInWithOAuth).not.toHaveBeenCalled()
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

const emailForm = (mode: string, next = '/app/wish') => {
    const form = new FormData()
    for (const [key, value] of Object.entries({
        mode, next, email: ' Demo@Example.com ', password: ' fixture ', confirm: ' fixture ',
    })) form.set(key, value)
    return form
}
const confirmed = { app_metadata: { provider: 'email' }, email_confirmed_at: '2026-01-01' }
const unconfirmed = { app_metadata: { provider: 'email' } }

describe('email accounts in production', () => {
    it.each([
        ['/app/wish', '/profile/setup?next=%2Fapp%2Fwish'],
        ['//other.example', '/profile/setup'],
    ])('routes confirmed password login through profile setup for %s', async (next, path) => {
        auth.signInWithPassword.mockResolvedValue({ data: { user: confirmed, session: {} } })
        await expect(submitEmail({}, emailForm('email', next))).rejects.toMatchObject({
            digest: expect.stringContaining(';' + path + ';'),
        })
        expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'demo@example.com', password: ' fixture ' })
        expect(auth.signInWithOtp).not.toHaveBeenCalled()
    })
    it('never returns credentials on a failed request', async () => {
        auth.signInWithPassword.mockRejectedValue(new Error('fixture'))
        const result = await submitEmail({}, emailForm('email'))
        expect(result.error).toBeTruthy()
        expect(JSON.stringify(result)).not.toContain('fixture')
    })
    it('revokes unexpected unconfirmed sessions and offers verification', async () => {
        auth.signInWithPassword.mockResolvedValue({ data: { user: unconfirmed, session: {} } })
        expect(await submitEmail({}, emailForm('email'))).toMatchObject({ screen: 'verify', email: 'demo@example.com' })
        expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
        auth.getUser.mockResolvedValue({ data: { user: unconfirmed } })
        const response = await updateSession(request('/app'))
        expect(response.headers.get('location')).toContain('/login')
        expect(response.cookies.get('sb-test-auth-token')?.maxAge).toBe(0)
    })
    it('accepts confirmed email sessions in production', async () => {
        auth.getUser.mockResolvedValue({ data: { user: confirmed } })
        expect((await updateSession(request('/app'))).headers.get('location')).toBeNull()
    })
    it('requests verification and resends only signup emails', async () => {
        auth.signUp.mockResolvedValue({ data: { session: null } })
        auth.resend.mockResolvedValue({ error: null })
        for (const mode of ['signup', 'resend']) {
            expect((await submitEmail({}, emailForm(mode))).screen).toBe('verify')
        }
        expect(auth.resend).toHaveBeenCalledWith({
            type: 'signup', email: 'demo@example.com',
            options: { emailRedirectTo: 'https://journal.example/auth/callback' },
        })
    })
    it.each(['signup', 'password'])('rejects mismatched confirmation for %s', async mode => {
        const form = emailForm(mode)
        form.set('confirm', 'other')
        expect((await submitEmail({}, form)).error).toBeTruthy()
        expect(auth.signUp).not.toHaveBeenCalled()
        expect(recovery.updateUser).not.toHaveBeenCalled()
    })
    it('sends recovery through an isolated PKCE client', async () => {
        recovery.resetPasswordForEmail.mockResolvedValue({ error: null })
        expect((await submitEmail({}, emailForm('forgot'))).screen).toBe('sent')
        expect(recovery.resetPasswordForEmail).toHaveBeenCalledWith('demo@example.com', {
            redirectTo: 'https://journal.example/auth/callback',
        })
        expect(setCookie).toHaveBeenCalledWith(expect.objectContaining({ value: 'recovery', httpOnly: true }))
        expect(setCookie).toHaveBeenCalledWith(expect.objectContaining({ value: '/app/wish', httpOnly: true }))
    })
    it('reports failed delivery without claiming success', async () => {
        recovery.resetPasswordForEmail.mockResolvedValue({ error: { code: 'over_email_send_rate_limit' } })
        const result = await submitEmail({}, emailForm('forgot'))
        expect(result.error).toBeTruthy()
        expect(result.screen).toBeUndefined()
        expect(setCookie).not.toHaveBeenCalled()
    })
    it.each(['recovery', null])('checks the exchanged recovery type %s', async redirectType => {
        recovery.exchangeCodeForSession.mockResolvedValue({ data: { user: confirmed, session: {}, redirectType } })
        const callback = request('/auth/callback?code=ok')
        callback.cookies.set('duribun-auth-flow', 'recovery')
        const result = await GET(callback)
        expect(result.headers.get('location')).toContain(redirectType ? '/login?mode=password' : '/login?authError=1')
        expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
        expect(recovery.signOut).toHaveBeenCalledTimes(redirectType ? 0 : 1)
    })
    it('does not authorize a password change with a social login', async () => {
        auth.getUser.mockResolvedValue({ data: { user: { app_metadata: { provider: 'google' } } } })
        recovery.getUser.mockResolvedValue({ data: { user: null } })
        expect((await updateSession(request('/login?mode=password'))).headers.get('location')).toBeNull()
        expect((await submitEmail({}, emailForm('password'))).error).toBeTruthy()
        expect(recovery.updateUser).not.toHaveBeenCalled()
    })
    it('closes the recovery session after saving the new password', async () => {
        recovery.getUser.mockResolvedValue({ data: { user: confirmed } })
        recovery.updateUser.mockResolvedValue({ error: null })
        expect((await submitEmail({}, emailForm('password'))).screen).toBe('updated')
        expect(recovery.signOut).toHaveBeenCalledWith({ scope: 'local' })
    })
})

describe('Android app callback', () => {
    const site = 'https://duribun.vercel.app'
    const code = '12345678-1234-1234-1234-123456789abc'
    const callback = (cookie = '', suffix = '', agent = 'Android 14; Chrome/127') => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', site)
        return new NextRequest(site + '/auth/callback?code=' + code + suffix, {
            headers: { 'user-agent': agent, cookie },
        })
    }

    it('hands off without exchanging in the external browser even with an old session', async () => {
        const response = await GET(callback('sb-test-auth-token=old'))
        expect(response.status).toBe(200)
        expect(response.headers.get('cache-control')).toContain('no-store')
        expect(response.headers.get('referrer-policy')).toBe('no-referrer')
        expect(response.headers.get('set-cookie')).toBeNull()
        const html = await response.text()
        expect(html).toContain('intent://duribun.vercel.app/auth/callback?code=' + code +
            '#Intent;scheme=https;package=app.duribun.preview;end')
        expect(html).toContain('두리번 앱으로 돌아가기')
        expect(html).toContain('only light')
        expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
    })

    it('uses separate browser and WebView sessions for a Kakao return', async () => {
        const browser = await GET(callback('sb-test-auth-token=old', '', 'Android; SamsungBrowser/27'))
        const markup = await browser.text()
        expect(markup).toContain('package=app.duribun.preview;end')
        expect(markup).not.toContain('sb-test-auth-token')
        expect(browser.headers.get('location')).toBeNull()
        expect(browser.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
        expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()

        auth.exchangeCodeForSession.mockResolvedValue({
            data: { session: {}, user: { app_metadata: { provider: 'kakao' } } },
        })
        const webview = await GET(callback(
            'duribun-auth-flow=login; duribun-oauth-next=%2Fapp%2Froom; sb-test-auth-token-code-verifier=mock',
            '', 'Android; wv',
        ))
        expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1)
        expect(auth.exchangeCodeForSession).toHaveBeenCalledWith(code)
        expect(webview.headers.get('location')).toBe(site + '/profile/setup?next=%2Fapp%2Froom')
        expect(webview.headers.get('cache-control')).toContain('no-store')
    })

    it.each(['https://preview.example.org', 'https://duribun.vercel.app.evil.example'])(
        'never launches the app for a different callback origin %s', async other => {
            vi.stubEnv('NEXT_PUBLIC_SITE_URL', site)
            const request = new NextRequest(other + '/auth/callback?code=' + code, {
                headers: { 'user-agent': 'Android' },
            })
            expect((await GET(request)).status).toBe(307)
        },
    )

    it('retains the recovery namespace for a browser email link', async () => {
        recovery.exchangeCodeForSession.mockResolvedValue({ data: {
            user: { email_confirmed_at: 'confirmed', app_metadata: { provider: 'email' } },
            session: {}, redirectType: 'recovery',
        } })
        const result = await GET(callback('duribun-auth-flow=recovery; duribun-recovery-code-verifier=mock'))
        expect(recovery.exchangeCodeForSession).toHaveBeenCalledWith(code)
        expect(result.headers.get('location')).toContain('mode=password')
        expect(auth.exchangeCodeForSession).not.toHaveBeenCalled()
    })

    it.each([
        ['duribun-auth-flow=login; duribun-oauth-next=%2Fapp%2Fwish', 'Android; wv'],
        ['duribun-auth-flow=login', 'Android'],
        ['sb-test-auth-token-code-verifier.0=value', 'Android'],
        ['', 'Android; wv'],
        ['', 'iPhone'],
    ])('keeps the original exchange for %s on %s', async (cookie, agent) => {
        auth.exchangeCodeForSession.mockResolvedValue({ data: { session: {}, user: { app_metadata: { provider: 'kakao' } } } })
        const response = await GET(callback(cookie, '', agent))
        expect(auth.exchangeCodeForSession).toHaveBeenCalledWith(code)
        expect(response.headers.get('location')).toContain('/profile/setup')
        if (cookie.includes('oauth-next')) expect(response.headers.get('location')).toContain('%2Fapp%2Fwish')
    })

    it.each(['&code=other', '&next=/app', '%23Intent', '&error=access_denied'])(
        'never creates an intent for extra or malformed input %s', async suffix => {
            const response = await GET(callback('', suffix))
            expect(response.status).toBe(307)
        }
    )
})

it('accepts only the exact account deletion return route',()=>{
    expect(profilePath('/delete-account')).toBe('/delete-account')
    for(const value of ['/delete-account?confirm=true','//delete-account','/delete-account/other'])expect(profilePath(value)).toBe('/profile/setup')
})
