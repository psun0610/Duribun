import { getEnv } from '@/lib/env'

// Supabase may append account_email even when the SDK receives only profile scopes.
// Keep its signed state and PKCE flow, but request only the configured consent items.
export async function getKakaoAuthorizationUrl(authorizeUrl: string, scopes: string) {
    const project = new URL(getEnv('NEXT_PUBLIC_SUPABASE_URL'))
    const source = new URL(authorizeUrl)
    if (source.origin !== project.origin || source.pathname !== '/auth/v1/authorize' ||
        source.searchParams.get('provider') !== 'kakao' || source.username || source.password) {
        return null
    }

    const response = await fetch(source, {
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
    })
    const location = response.headers.get('location')
    if (response.status !== 302 || !location) return null

    const target = new URL(location)
    const params = target.searchParams
    if (target.origin !== 'https://kauth.kakao.com' || target.pathname !== '/oauth/authorize' ||
        target.username || target.password || target.hash ||
        params.getAll('redirect_uri').length !== 1 ||
        params.get('redirect_uri') !== project.origin + '/auth/v1/callback' ||
        !params.get('state') || !params.get('client_id') || params.get('response_type') !== 'code') {
        return null
    }

    params.set('scope', scopes)
    return target.href
}
