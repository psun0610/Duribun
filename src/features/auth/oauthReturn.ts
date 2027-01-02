import { NextResponse, type NextRequest } from 'next/server'
import { normalizeInternalRedirectPath } from './routing'

const name = 'duribun-oauth-next'
const path = '/auth/callback'
export const flowCookieName = 'duribun-auth-flow'

export const oauthReturnCookie = (next: string, site: string) => ({
    name,
    value: encodeURIComponent(next).length <= 3000 ? next : '/app',
    path,
    maxAge: 600,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: site.startsWith('https://'),
})

// This selects the verifier namespace only. The exchange must still prove recovery.
export const flowCookie = (site: string, recovery = false) => ({
    ...oauthReturnCookie(recovery ? 'recovery' : 'login', site),
    name: flowCookieName,
})

export const readReturnPath = (request: NextRequest) => {
    const value = request.nextUrl.searchParams.get('next') ?? request.cookies.get(name)?.value
    const next = normalizeInternalRedirectPath(value, '/app')
    if (next === '/delete-account') return next
    if (/[\\\s]/.test(next)) return '/app'
    const url = new URL(next, request.nextUrl.origin)
    if (url.origin !== request.nextUrl.origin ||
        !(url.pathname === '/app' || url.pathname.startsWith('/app/'))) return '/app'
    return next
}

export const finishCallback = (url: URL) => {
    const response = NextResponse.redirect(url)
    response.cookies.set({ ...oauthReturnCookie('', url.origin), maxAge: 0 })
    response.cookies.set({ ...flowCookie(url.origin), maxAge: 0 })
    response.headers.set('Cache-Control', 'private, no-store')
    return response
}
