'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { createServerSupabaseClient } from '@/lib/supabase/server'

const mapCoupleDisconnectErrorMessage = (message?: string, code?: string) => {
    if (!message) {
        return '지금은 처리할 수 없어요. 다시 해볼까요?'
    }

    if (message.includes('Authentication required')) {
        return '로그인이 풀렸어요. 다시 들어와 주세요.'
    }

    if (message.includes('Active couple required')) {
        return '활성 커플만 연결 해제를 요청할 수 있어요.'
    }

    if (
        message.includes('Disconnect pending couple required') ||
        message.includes('Unexpired disconnect pending couple required')
    ) {
        return '지금은 되돌릴 수 있는 상태가 아니에요.'
    }

    if (message.includes('permission denied')) {
        return '지금은 처리할 수 없어요. 잠시 뒤에 다시 해주세요.'
    }

    if (
        code === '42883' ||
        message.includes('function') ||
        message.includes('schema cache')
    ) {
        return '지금은 처리할 수 없어요. 잠시 뒤에 다시 해주세요.'
    }

    return `커플 연결 해제 상태를 변경하지 못했어요. (${code ?? 'unknown'})`
}

const getAuthenticatedSupabase = async () => {
    const supabase = await createServerSupabaseClient()
    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    return supabase
}

export const requestCoupleDisconnect = async () => {
    const supabase = await getAuthenticatedSupabase()
    const { error } = await supabase.rpc('request_couple_disconnect')

    if (error) {
        console.error('Failed to request couple disconnect', {
            code: error.code,
            message: error.message,
        })

        redirect(
            `/app?disconnectError=${encodeURIComponent(
                mapCoupleDisconnectErrorMessage(error.message, error.code)
            )}`
        )
    }

    revalidatePath('/app', 'layout')
    revalidatePath('/couple/connect')
    redirect('/app')
}

export const cancelCoupleDisconnect = async () => {
    const supabase = await getAuthenticatedSupabase()
    const { error } = await supabase.rpc('cancel_couple_disconnect')

    if (error) {
        console.error('Failed to cancel couple disconnect', {
            code: error.code,
            message: error.message,
        })

        redirect(
            `/app?disconnectError=${encodeURIComponent(
                mapCoupleDisconnectErrorMessage(error.message, error.code)
            )}`
        )
    }

    revalidatePath('/app', 'layout')
    revalidatePath('/couple/connect')
    redirect('/app')
}
