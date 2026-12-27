import { createServerSupabaseClient, getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import type { Result } from './types'

// Only on a fresh document. Both requests use the same user's cookie-bound
// client. Never send an RPC response to the page before Auth confirms identity.
export async function initialJournal(): Promise<Result | null> {
    try {
        const client = await createServerSupabaseClient()
        const [user, {data, error}] = await Promise.all([
            getServerUser(client),
            client.rpc('v2', {p_action:'state', p_input:{}}),
        ])
        if (!user || error || !data || typeof data !== 'object' || !('ok' in data)) return null
        const state = data as Result
        if (!state.ok || state.status !== 'active' || state.self?.id !== user.id || !state.coupleId) return null
        const { avatarUrl } = getProfileInitialValues({
            profile:null, appMetadata:user.app_metadata, userMetadata:user.user_metadata,
            userEmail:user.email ?? null,
        })
        return avatarUrl?.startsWith('https://') ? {...state, providerAvatar:avatarUrl} : state
    } catch {
        return null
    }
}
