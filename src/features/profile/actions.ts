'use server'

import { validBirthday } from './utils/birthday'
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
        const email = String(form.get('email') ?? '').trim()
        const name = String(form.get('name') ?? '').trim()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: 'email' }
        if (!name || [...name].length > 20) return { error: 'name' }
        const birth = String(form.get('birthDate') ?? '')
        if (!validBirthday(birth)) return {error:'birthDate'}
        const gender=form.get('gender') || null
        if (gender!==null && gender!=='female' && gender!=='male') return {error:'failed'}
        const avatar = form.get('photo') === 'provider' ? initial.avatarUrl : null
        const { error } = await db.rpc('complete_pair_profile', {
            p_name:name, p_email:email, p_avatar:avatar || null, p_birth:birth,...(gender ? {p_gender:gender} : {}),
        })
        if (error) return { error: 'failed' }
    } catch {
        return { error: 'failed' }
    }
    redirect('/couple/connect')
}
