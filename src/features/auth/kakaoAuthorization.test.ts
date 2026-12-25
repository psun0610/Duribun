import { afterEach, describe, expect, it, vi } from 'vitest'
import { getKakaoAuthorizationUrl } from './kakaoAuthorization'

const project = 'https://project.supabase.co'
const source = project + '/auth/v1/authorize?provider=kakao&code_challenge=abc'
const scopes = 'profile_image profile_nickname'
const target = new URL('https://kauth.kakao.com/oauth/authorize')
target.search = new URLSearchParams({
    redirect_uri: project + '/auth/v1/callback',
    state: 'signed+state/=',
    client_id: 'test',
    response_type: 'code',
    scope: 'account_email profile_image profile_nickname',
}).toString()

function mockRedirect(location: string) {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', project)
    const request = vi.fn().mockResolvedValue(Response.redirect(location, 302))
    vi.stubGlobal('fetch', request)
    return request
}

afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

describe('Kakao consent redirect', () => {
    it('limits final consent while preserving Supabase state and challenge', async () => {
        const request = mockRedirect(target.href)
        const result = await getKakaoAuthorizationUrl(source, scopes)
        expect(request).toHaveBeenCalledWith(new URL(source), expect.objectContaining({
            redirect: 'manual', cache: 'no-store',
        }))
        const expected = new URL(target)
        expected.searchParams.set('scope', scopes)
        expect(result).toBe(expected.href)
    })

    it.each([
        target.href.replace('kauth.kakao.com', 'other.example'),
        target.href.replace('project.supabase.co', 'other.example'),
        target.href + '&redirect_uri=another',
        target.href.replace('state=', 'absent='),
    ])('rejects invalid redirect %s', async location => {
        mockRedirect(location)
        expect(await getKakaoAuthorizationUrl(source, scopes)).toBeNull()
    })

    it('does not fetch an unrelated project', async () => {
        const request = mockRedirect(target.href)
        expect(await getKakaoAuthorizationUrl('https://example.org', scopes)).toBeNull()
        expect(request).not.toHaveBeenCalled()
    })
})
