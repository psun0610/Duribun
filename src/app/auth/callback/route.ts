import type { NextRequest } from 'next/server'
import { finishCallback, readReturnPath } from '@/features/auth/oauthReturn'
import { getSiteUrl, allowEmailLogin } from '@/lib/env'
import { createRouteHandlerSupabaseClient } from '@/lib/supabase/server'
import { profilePath } from '@/features/auth/routing'

export const GET = async (request: NextRequest) => {
    const params = new URL(request.url).searchParams
    const next = readReturnPath(request)
    const code = params.get('code')
    const site = getSiteUrl()
    const failed = () => finishCallback(new URL(
        '/login?authError=1&next=' + encodeURIComponent(next), site
    ))
    if (!code || params.has('error') || params.has('error_code')) return failed()
    try {
        const supabase = await createRouteHandlerSupabaseClient()
        const { data, error } = await supabase.auth.exchangeCodeForSession(code)
        if (error || !data.session || !data.user) return failed()
        if (data.user.app_metadata.provider === 'email' && !allowEmailLogin()) {
            await supabase.auth.signOut({ scope: 'local' })
            return failed()
        }
        return finishCallback(new URL(profilePath(next), site))
    } catch {
        return failed()
    }
}
