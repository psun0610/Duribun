import { createServerSupabaseClient, getServerUser } from '@/lib/supabase/server'
import { getProfileInitialValues } from '@/features/profile/utils/profileMetadata.utils'
import { journalCaller } from './gateway'
import { initialVisits } from './placeStream'

// A number of webviews omit Fetch Metadata. The absence of this optional
// header must not force a second state round trip on a real document.
export const homeDocument = (headers: Pick<Headers,'get'|'has'>) => {
    const mode = headers.get('sec-fetch-mode')
    const dest = headers.get('sec-fetch-dest')
    return (!mode || mode==='navigate') && (!dest || dest==='document') &&
        !['rsc','next-router-prefetch','next-router-segment-prefetch','next-action','next-router-state-tree']
            .some(key=>headers.has(key)) &&
        !/prefetch|prerender/i.test([headers.get('purpose'),headers.get('sec-purpose')].join(' '))
}

// Only on a fresh document. Both requests use the same user's cookie-bound
// client. Never send an RPC response to the page before Auth confirms identity.
const readSession = async () => {
    try {
        const client = await createServerSupabaseClient()
        const call = journalCaller(client)
        const [user,state] = await Promise.all([getServerUser(client),call('state')])
        if (!user || !state.ok || state.status !== 'active' || state.self?.id !== user.id || !state.coupleId) return null
        const { avatarUrl } = getProfileInitialValues({
            profile:null, appMetadata:user.app_metadata, userMetadata:user.user_metadata,
            userEmail:user.email ?? null,
        })
        if (avatarUrl?.startsWith('https://')) state.providerAvatar = avatarUrl
        return {state,db:{uid:user.id,call}}
    } catch {
        return null
    }
}

export const initialJournal = () => {
    const session = readSession()
    // Pass only the two sanitized promises through React. Never serialize
    // the caller, token, storage paths outside the authorized result or a raw RPC.
    const state = session.then(value=>value?.state ?? null)
    const visits = session.then(value=>{
        if (!value?.state.coupleId || value.state.pair?.guide==='new') return null
        return initialVisits(value.db,value.state.coupleId)
    }).catch(()=>null)
    return {state,visits}
}
