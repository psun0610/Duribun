'use server'

import { redirect } from 'next/navigation'
import { createServerSupabaseClient, getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from './utils/profileMetadata.utils'
import type { ProfileFormState } from './types/profileAction.types'

export const saveProfile = async (_: ProfileFormState, form: FormData): Promise<ProfileFormState> => {
    try {
        const db = await createServerSupabaseClient()
        const user = await getServerUser(db)
        if (!user || user.id !== form.get('owner')) return { error: 'session' }
        const initial = getProfileInitialValues({
            appMetadata: user.app_metadata,
            userEmail: user.email ?? null,
            userMetadata: user.user_metadata,
            profile: null,
        })
        const email = initial.email || String(form.get('email') ?? '').trim()
        const name = String(form.get('name') ?? '').trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: 'email' }
        if (!name || [...name].length > 20) return { error: 'name' }
        const avatar = form.get('photo') === 'provider' ? initial.avatarUrl : null
        const { error } = await db.from('profiles').insert({
            id: user.id, email, display_name: name, avatar_url: avatar || null,
        })
        if (error && error.code !== '23505') return { error: 'failed' }
    } catch {
        return { error: 'failed' }
    }
    redirect('/couple/connect')
}
