export const protectedRoutes = ['/app', '/profile/setup', '/couple/connect']

export const isProtectedPath = (pathname: string) =>
    protectedRoutes.some(route => pathname === route || pathname.startsWith(route + '/'))

const destinations = /^\/app(?:\/(?:places(?:\/(?:new|[a-f0-9-]{36}\/review(?:\/new)?))?|wish|friends|explore|settings|room|wardrobe))?$/

export const normalizeInternalRedirectPath = (value: unknown, fallback: string) => {
    if (typeof value !== 'string' || !value.startsWith('/') || /[\\\s]/.test(value)) return fallback
    const path = value.split(/[?#]/)[0]
    if (value === '/delete-account') return value
    return destinations.test(path) ? value : fallback
}

export const profilePath = (next: unknown) => {
    const target = normalizeInternalRedirectPath(next, '/app')
    if (target === '/delete-account') return target
    return target === '/app' ? '/profile/setup' : '/profile/setup?next=' + encodeURIComponent(target)
}

export const getAuthGateRedirect = ({
    pathname, isAuthenticated, next, search = '',
}: {
    pathname: string
    isAuthenticated: boolean
    next?: string | null
    search?: string
}) => {
    if (!isAuthenticated && isProtectedPath(pathname)) {
        const target = normalizeInternalRedirectPath(pathname + search,
            normalizeInternalRedirectPath(next, '/app'))
        return '/login?next=' + encodeURIComponent(target)
    }
    if (isAuthenticated && (pathname === '/login' || pathname === '/')) return profilePath(next)
    return null
}
