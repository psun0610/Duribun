import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import type { Database } from '@/types/database'
import { getAuthGateRedirect, isProtectedPath } from '@/features/auth/routing'
import { isStaleRefreshTokenError, isTransientAuthError } from '@/lib/supabase/authError'
import { getEnv } from '@/lib/env'

const isSupabaseAuthCookie = (cookieName: string) => {
    return cookieName.startsWith('sb-') && cookieName.includes('auth-token')
}

const clearSupabaseAuthCookies = (
    request: NextRequest,
    response: NextResponse
) => {
    request.cookies
        .getAll()
        .filter(cookie => isSupabaseAuthCookie(cookie.name))
        .forEach(cookie => {
            request.cookies.delete(cookie.name)
            response.cookies.set(cookie.name, '', {
                maxAge: 0,
                path: '/',
            })
        })
}

export const updateSession = async (request: NextRequest) => {
    let response = NextResponse.next({
        request,
    })
    const pathname = request.nextUrl.pathname
    const shouldCheckAuth = isProtectedPath(pathname) || pathname === '/login' || pathname === '/'

    if (!shouldCheckAuth) {
        return response
    }

    const supabase = createServerClient<Database>(
        getEnv('NEXT_PUBLIC_SUPABASE_URL'),
        getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
        {
            cookies: {
                getAll: () => {
                    return request.cookies.getAll()
                },
                setAll: cookiesToSet => {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    )
                    response = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    let temporaryFailure = false
    let isAuthenticated = false
    let hasStaleAuthTokens = false

    try {
        const {
            data: { user },
            error,
        } = await supabase.auth.getUser()

        temporaryFailure = isTransientAuthError(error)
        isAuthenticated = Boolean(user && !error &&
            (user.app_metadata.provider !== 'email' || user.email_confirmed_at))
        if (user && !isAuthenticated) hasStaleAuthTokens = true

        // getUser는 대부분 던지지 않고 error를 반환합니다. 반환된 쪽도 검사합니다.
        if (!user && error && isStaleRefreshTokenError(error)) {
            hasStaleAuthTokens = true
        }
    } catch (error) {
        temporaryFailure = isTransientAuthError(error)
        if (isStaleRefreshTokenError(error)) {
            hasStaleAuthTokens = true
        } else {
            console.error('Failed to resolve the session in middleware', {
                message: error instanceof Error ? error.message : String(error),
                pathname,
            })
        }
    }

    if (temporaryFailure && isProtectedPath(pathname)) {
        return new NextResponse('연결이 불안정해요. 잠시 후 새로고침해 주세요.', {
            status:503, headers:{'Cache-Control':'private, no-store','Content-Type':'text/plain; charset=utf-8'},
        })
    }
    if (hasStaleAuthTokens) {
        clearSupabaseAuthCookies(request, response)
    }

    const redirectPath = getAuthGateRedirect({
        pathname,
        search: request.nextUrl.search,
        isAuthenticated,
        next: request.nextUrl.searchParams.get('next'),
    })

    const resetting = pathname === '/login' && request.nextUrl.searchParams.get('mode') === 'password'
    if (redirectPath && !resetting) {
        const redirectResponse = NextResponse.redirect(
            new URL(redirectPath, request.url)
        )

        for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie)
        redirectResponse.headers.set('Cache-Control', 'private, no-store')
        return redirectResponse
    }

    response.headers.set('Cache-Control', 'private, no-store')
    return response
}
