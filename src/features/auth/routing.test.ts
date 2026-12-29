import { describe, expect, it } from 'vitest'
import { getAuthGateRedirect, isProtectedPath } from './routing'

describe('auth gate routing', () => {
    it.each(['/app/friends?friendInvite=demo1234', '/app/explore', '/app/room', '/app/wardrobe', '/app/wardrobe?from=room'])('preserves %s through sign-in and setup', next => {
        const [pathname, search] = next.split('?')
        expect(getAuthGateRedirect({pathname, search: search ? '?' + search : '', isAuthenticated:false}))
            .toBe('/login?next=' + encodeURIComponent(next))
        expect(getAuthGateRedirect({pathname:'/login', next, isAuthenticated:true}))
            .toBe('/profile/setup?next=' + encodeURIComponent(next))
    })
    it.each(['/app/room/../settings','/app/wardrobex','//someone.example/app/room'])('rejects %s', next => {
        expect(getAuthGateRedirect({pathname:'/login', next, isAuthenticated:true})).toBe('/profile/setup')
    })

    it('marks app routes as protected', () => {
        expect(isProtectedPath('/app')).toBe(true)
        expect(isProtectedPath('/app/places')).toBe(true)
        expect(isProtectedPath('/profile/setup')).toBe(true)
        expect(isProtectedPath('/login')).toBe(false)
    })

    it('redirects anonymous users away from protected routes', () => {
        expect(
            getAuthGateRedirect({
                pathname: '/app',
                isAuthenticated: false,
            })
        ).toBe('/login?next=%2Fapp')
    })

    it('allows authenticated users into protected routes', () => {
        expect(
            getAuthGateRedirect({
                pathname: '/app',
                isAuthenticated: true,
            })
        ).toBeNull()
    })

    it('redirects authenticated users away from login', () => {
        expect(
            getAuthGateRedirect({
                pathname: '/login',
                isAuthenticated: true,
            })
        ).toBe('/profile/setup')
    })

    it('redirects authenticated users away from login to the requested next path', () => {
        expect(
            getAuthGateRedirect({
                pathname: '/login',
                isAuthenticated: true,
                next: '/app/places',
            })
        ).toBe('/profile/setup?next=%2Fapp%2Fplaces')
    })

    it('falls back when the requested next path is unsafe', () => {
        expect(
            getAuthGateRedirect({
                pathname: '/login',
                isAuthenticated: true,
                next: 'https://example.com',
            })
        ).toBe('/profile/setup')
    })
})
