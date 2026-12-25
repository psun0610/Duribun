import { afterEach, describe, expect, it, vi } from 'vitest'
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server'
import { config } from '@/proxy'
import { GET } from './route'

const path = '/api/auth/naver/userinfo'
const request = (authorization?: string) => new Request('https://example.test' + path, {
    headers: authorization ? { Authorization: authorization } : {},
})
const bearer = 'Bearer test-token_1.2+/=='

afterEach(() => {
    vi.unstubAllGlobals()
})

describe('Naver UserInfo', () => {
    it('does not require an existing Supabase browser session', () => {
        expect(unstable_doesMiddlewareMatch({ config, url: path })).toBe(false)
    })

    it.each([undefined, 'Basic test', 'Bearer', 'Bearer token, Bearer other'])(
        'rejects invalid authorization before contacting Naver (%s)', async header => {
            const fetchProfile = vi.fn()
            vi.stubGlobal('fetch', fetchProfile)
            const response = await GET(request(header))
            expect(response.status).toBe(401)
            expect(response.headers.get('cache-control')).toContain('no-store')
            expect(fetchProfile).not.toHaveBeenCalled()
        }
    )

    it('forwards only the bearer and returns only the allowed claims', async () => {
        const fetchProfile = vi.fn().mockResolvedValue(Response.json({
            resultcode: '00',
            response: {
                id: '123', nickname: '별', profile_image: 'https://example.test/avatar',
                email: 'private@example.test', name: 'private', mobile: 'private',
            },
        }))
        vi.stubGlobal('fetch', fetchProfile)
        const response = await GET(request(bearer))
        expect(fetchProfile).toHaveBeenCalledWith('https://openapi.naver.com/v1/nid/me', {
            headers: { Authorization: bearer }, redirect: 'error', cache: 'no-store',
            signal: expect.any(AbortSignal),
        })
        expect(response.headers.get('cache-control')).toContain('no-store')
        expect(await response.json()).toEqual({
            sub: '123', name: '별', picture: 'https://example.test/avatar',
        })
    })

    it('accepts a profile with only an ID and ignores unsafe pictures', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
            resultcode: '00', response: { id: '123', profile_image: 'javascript:alert(1)' },
        })))
        expect(await (await GET(request(bearer))).json()).toEqual({ sub: '123' })
    })

    it('hides upstream errors and rejects missing IDs', async () => {
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce(new Response('private', { status: 401 }))
            .mockResolvedValueOnce(Response.json({ resultcode: '00', response: {} }))
            .mockRejectedValueOnce(new Error('private')))
        for (const status of [401, 502, 502]) {
            const response = await GET(request(bearer))
            expect(response.status).toBe(status)
            expect(response.headers.get('cache-control')).toContain('no-store')
            expect(await response.text()).not.toContain('private')
        }
    })
})
