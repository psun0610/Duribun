import { NextResponse, type NextRequest } from 'next/server'
import { getSiteUrl, allowEmailLogin } from '@/lib/env'
import { createRouteHandlerSupabaseClient } from '@/lib/supabase/server'
import { normalizeInternalRedirectPath, profilePath } from '@/features/auth/routing'

export const GET = async (request: NextRequest) => {
    const params = new URL(request.url).searchParams
    const next = normalizeInternalRedirectPath(params.get('next'), '/app')
    const code = params.get('code')
    const site = getSiteUrl()
    const failed = () => NextResponse.redirect(new URL(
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
        return NextResponse.redirect(new URL(profilePath(next), site))
    } catch {
        return failed()
    }
}
