'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Provider } from '@supabase/supabase-js'
import { allowEmailLogin, getEnv, getSiteUrl } from '@/lib/env'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { normalizeInternalRedirectPath } from '@/features/auth/routing'
import { getKakaoAuthorizationUrl } from './kakaoAuthorization'
import { getLoginProviders } from './components/LoginPanel/const/loginPanel.const'
import { flowCookie, oauthReturnCookie } from './oauthReturn'

const providerMap = {
    kakao: 'kakao',
    google: 'google',
    naver: process.env.SUPABASE_AUTH_NAVER_PROVIDER_ID ?? 'custom:naver',
} as const

type SupportedProvider = keyof typeof providerMap

const providerScopes = (provider: SupportedProvider) => {
    if (provider !== 'kakao') return undefined
    return process.env.KAKAO_REQUEST_ACCOUNT_EMAIL === 'true'
        ? 'profile_image profile_nickname account_email'
        : 'profile_image profile_nickname'
}

const parseEmail = (value: FormDataEntryValue | null) => {
    if (typeof value !== 'string') {
        return ''
    }

    return value.trim().toLowerCase()
}

const parseNextPath = (value: FormDataEntryValue | null) => {
    if (typeof value !== 'string') {
        return '/app'
    }

    return normalizeInternalRedirectPath(value, '/app')
}

/**
 * OAuth 콜백 주소는 요청의 origin 헤더가 아니라 설정된 사이트 주소로 고정합니다.
 * 카카오톡 인앱 브라우저처럼 origin이 비거나 다르게 오는 환경에서는
 * Supabase 허용 목록과 어긋나 로그인이 카카오 화면으로 되돌아갑니다.
 */
const buildCallbackUrl = () => {
    return `${getSiteUrl()}/auth/callback`
}

const parseProvider = (value: FormDataEntryValue | null): SupportedProvider => {
    if (value === 'kakao' || value === 'naver' || value === 'google') {
        return value
    }

    throw new Error('Unsupported auth provider')
}

export const signInWithProvider = async (formData: FormData) => {
    const selectedProvider = parseProvider(formData.get('provider'))
    const nextPath = parseNextPath(formData.get('next'))
    const option = getLoginProviders().find(item => item.value === selectedProvider)
    if (!option || ('disabled' in option && option.disabled)) {
        redirect('/login?authError=1&next=' + encodeURIComponent(nextPath))
    }
    const provider = providerMap[selectedProvider] as Provider
    const scopes = providerScopes(selectedProvider)
    const supabase = await createServerSupabaseClient()

    const result = await supabase.auth.signInWithOAuth({
        provider,
        options: {
            redirectTo: buildCallbackUrl(),
            scopes,
        },
    }).catch(() => null)
    const url = result?.data.url
    const destination = url && scopes
        ? await getKakaoAuthorizationUrl(url, scopes).catch(() => null)
        : url
    if (destination) {
        const store = await cookies()
        store.set(flowCookie(getSiteUrl()))
        store.set(oauthReturnCookie(nextPath, getSiteUrl()))
        redirect(destination)
    }
    redirect('/login?authError=1&next=' + encodeURIComponent(nextPath))
}

export const signInWithEmail = async (formData: FormData) => {
    const email = parseEmail(formData.get('email'))
    const nextPath = parseNextPath(formData.get('next'))

    if (!email || !allowEmailLogin()) redirect('/login?authError=1')

    const supabase = await createServerSupabaseClient()
    const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
            emailRedirectTo: buildCallbackUrl() + '?next=' + encodeURIComponent(nextPath),
            shouldCreateUser: true,
        },
    }).catch(() => ({ error: true }))
    if (error) redirect('/login?authError=1&next=' + encodeURIComponent(nextPath))

    redirect(`/login?emailSent=1&next=${encodeURIComponent(nextPath)}`)
}

export const signOut = async () => {
    const supabase = await createServerSupabaseClient()
    const result = await supabase.auth.signOut({ scope: 'local' }).catch(() => null)
    if (!result || result.error) {
        const store = await cookies()
        const ref = new URL(getEnv('NEXT_PUBLIC_SUPABASE_URL')).hostname.split('.')[0]
        for (const {name} of store.getAll()) {
            if (name.startsWith('sb-' + ref + '-auth-token')) store.delete(name)
        }
    }
    redirect('/login')
}
