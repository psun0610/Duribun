import type { NextRequest } from 'next/server'
import { finishCallback, flowCookieName, readReturnPath } from '@/features/auth/oauthReturn'
import { getSiteUrl } from '@/lib/env'
import { createRecoveryClient } from '@/features/auth/recovery'
import { createRouteHandlerSupabaseClient } from '@/lib/supabase/server'
import { profilePath } from '@/features/auth/routing'
import { androidAuthReturn } from '@/features/auth/androidAuthReturn'

export const GET = async (request: NextRequest) => {
    const params = new URL(request.url).searchParams
    const next = readReturnPath(request)
    const code = params.get('code')
    const site = getSiteUrl()
    const failed = () => finishCallback(new URL(
        '/login?authError=1&next=' + encodeURIComponent(next), site
    ))
    if (!code || params.has('error') || params.has('error_code')) return failed()
    const handoff = androidAuthReturn(request, site, code)
    if (handoff) return handoff
    try {
        const recovery = request.cookies.get(flowCookieName)?.value === 'recovery'
        const supabase = recovery ? await createRecoveryClient() : await createRouteHandlerSupabaseClient()
        const { data, error } = await supabase.auth.exchangeCodeForSession(code)
        if (error || !data.session || !data.user) return failed()
        const recoveryCode = 'redirectType' in data && data.redirectType === 'recovery'
        if (recoveryCode !== recovery ||
            ((recovery || data.user.app_metadata.provider === 'email') && !data.user.email_confirmed_at)) {
            await supabase.auth.signOut({ scope: 'local' })
            return failed()
        }
        if (recovery) return finishCallback(new URL('/login?mode=password&next=' + encodeURIComponent(next), site))
        return finishCallback(new URL(profilePath(next), site))
    } catch {
        return failed()
    }
}
