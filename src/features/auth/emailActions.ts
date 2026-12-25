'use server'

import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { getSiteUrl } from '@/lib/env'
import { createServerSupabaseClient } from '@/lib/supabase/server'
import { createRecoveryClient } from './recovery'
import { flowCookie, oauthReturnCookie } from './oauthReturn'
import { normalizeInternalRedirectPath, profilePath } from './routing'

export type EmailState = {
    error?: string
    message?: string
    email?: string
    screen?: 'verify' | 'sent' | 'updated'
}

const unavailable = { error: '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.' }
const expired = { error: '비밀번호 변경 링크가 만료됐어요. 새 링크를 요청해 주세요.' }
const deliveryError = { error: '메일 요청에 실패했어요. 잠시 후 다시 시도해 주세요.' }

const rememberReturn = async (next: string, recovery = false) => {
    const jar = await cookies()
    jar.set(oauthReturnCookie(next, getSiteUrl()))
    jar.set(flowCookie(getSiteUrl(), recovery))
}

const submit = async (data: FormData, next: string): Promise<EmailState | null> => {
    const mode = data.get('mode')
    const password = data.get('password')
    if (mode === 'signup' || mode === 'password') {
        if (typeof password !== 'string' || password.length < 8) {
            return { error: '비밀번호를 8자 이상 입력해 주세요.' }
        }
        if (password !== data.get('confirm')) return { error: '비밀번호가 일치하지 않아요.' }
        if (mode === 'password') {
            const { auth } = await createRecoveryClient()
            const { data: account, error } = await auth.getUser()
            if (error || !account.user?.email_confirmed_at) return expired
            const result = await auth.updateUser({ password })
            if (result.error) return { error: '다른 비밀번호를 사용하거나 새 링크를 요청해 주세요.' }
            await auth.signOut({ scope: 'local' })
            return { screen: 'updated', message: '새 비밀번호로 로그인해 주세요.' }
        }
    }

    const address = data.get('email')
    const email = typeof address === 'string' ? address.trim().toLowerCase() : ''
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: '이메일 주소를 확인해 주세요.' }
    }
    const callback = getSiteUrl() + '/auth/callback'
    if (mode === 'forgot') {
        const { auth } = await createRecoveryClient()
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callback })
        if (error && error.code !== 'user_not_found') return deliveryError
        await rememberReturn(next, true)
        return { screen: 'sent', email, message: '가입한 이메일의 받은편지함과 스팸함을 확인하고 이 브라우저에서 링크를 열어 주세요.' }
    }

    const { auth } = await createServerSupabaseClient()
    const verify: EmailState = {
        screen: 'verify', email, message: '메일함에서 인증 링크를 이 브라우저로 열어 주세요.',
    }
    if (mode === 'resend') {
        const { error } = await auth.resend({ type: 'signup', email, options: { emailRedirectTo: callback } })
        if (error && error.code !== 'user_not_found') return deliveryError
        await rememberReturn(next)
        return verify
    }
    if (typeof password !== 'string' || !password) return { error: '비밀번호를 입력해 주세요.' }
    if (mode === 'signup') {
        const { data: signup, error } = await auth.signUp({ email, password, options: { emailRedirectTo: callback } })
        if (error?.code === 'weak_password') return { error: '더 안전한 비밀번호를 입력해 주세요.' }
        if (error && error.code !== 'user_already_exists') return deliveryError
        if (signup.session) {
            if (signup.user?.email_confirmed_at) return null
            await auth.signOut({ scope: 'local' })
        }
        await rememberReturn(next)
        return verify
    }
    if (mode !== 'email') return unavailable
    const { data: login, error } = await auth.signInWithPassword({ email, password })
    if (error?.code === 'email_not_confirmed') return verify
    if (error || !login.session || !login.user) return { error: '이메일과 비밀번호를 확인해 주세요.' }
    if (!login.user.email_confirmed_at) {
        await auth.signOut({ scope: 'local' })
        return verify
    }
    return null
}

export async function submitEmail(_previous: EmailState, data: FormData): Promise<EmailState> {
    const next = normalizeInternalRedirectPath(data.get('next'), '/app')
    const result = await submit(data, next).catch(() => unavailable)
    if (result) return result
    redirect(profilePath(next))
}
