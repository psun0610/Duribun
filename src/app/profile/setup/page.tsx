import { redirect } from 'next/navigation'

import { createServerSupabaseClient, getServerUser } from '@/lib/supabase/server'
import { normalizeInternalRedirectPath, profilePath } from '@/features/auth/routing'
import { ProfileSetupForm } from '@/features/profile/components/ProfileSetupForm'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { runV2 } from '@/features/v2/actions'
import { Retry } from '@/features/auth/components/Retry'

const ProfileSetupPage = async ({ searchParams }: { searchParams: Promise<{ next?: string }> }) => {
    const next = normalizeInternalRedirectPath((await searchParams).next, '/app')
    const supabase = await createServerSupabaseClient()
    const user = await getServerUser(supabase).catch(() => null)
    const retry = <Retry href={profilePath(next)} />
    if (!user) return retry

    const { data: profile, error } = await supabase
        .from('profiles').select('id').eq('id', user.id).maybeSingle()
    if (error) return retry
    if (profile) {
        const state = await runV2('state')
        if (!state.ok || !state.status) return retry
        if (state.status === 'none' || state.status === 'waiting') redirect('/couple/connect')
        redirect(state.status === 'active' ? next : '/app')
    }

    const initialValues = getProfileInitialValues({
        appMetadata: user.app_metadata,
        profile: null,
        userEmail: user.email ?? null,
        userMetadata: user.user_metadata,
    })
    return <ProfileSetupForm owner={user.id} initialValues={initialValues} />
}

export default ProfileSetupPage
