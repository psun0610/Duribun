import { NextRequest } from 'next/server'
import { describe, expect, it } from 'vitest'
import { finishCallback, oauthReturnCookie, readReturnPath } from './oauthReturn'

const site = 'https://journal.example'
const callback = site + '/auth/callback'

describe('OAuth return path', () => {
    it('limits the cookie to the callback and clears it on redirect', () => {
        const next = '/app/places?view=list'
        const cookie = oauthReturnCookie(next, site)
        expect(cookie).toMatchObject({
            httpOnly: true, sameSite: 'lax', secure: true, path: '/auth/callback', maxAge: 600,
        })
        const request = new NextRequest(callback)
        request.cookies.set(cookie.name, cookie.value)
        expect(readReturnPath(request)).toBe(next)
        const result = finishCallback(new URL(next, site))
        expect(result.cookies.get(cookie.name)).toMatchObject({ maxAge: 0, path: cookie.path })
    })

    it('uses an explicit legacy or email next ahead of any stale cookie', () => {
        const request = new NextRequest(callback + '?next=%2Fapp%2Fplaces')
        request.cookies.set('duribun-oauth-next', '/app/settings')
        expect(readReturnPath(request)).toBe('/app/places')
    })

    it.each(['//example.org', '/\\evil.example', '/app/../login', '/auth/callback', '/api/test'])(
        'rejects an unsafe cookie %s', value => {
            const request = new NextRequest(callback)
            request.cookies.set('duribun-oauth-next', value)
            expect(readReturnPath(request)).toBe('/app')
        }
    )
})
