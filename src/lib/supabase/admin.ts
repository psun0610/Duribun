import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
import { getEnv } from '@/lib/env'

/**
 * service_role 키를 쓰는 관리자용 클라이언트입니다.
 * RLS를 우회합니다. 정리 작업과 사용자 RPC에서 허용된 사진 경로에만 사용합니다.
 */
export const createAdminSupabaseClient = () => {
    return createClient<Database>(
        getEnv('NEXT_PUBLIC_SUPABASE_URL'),
        getEnv('SUPABASE_SERVICE_ROLE_KEY'),
        {
            auth: {
                autoRefreshToken: false,
                persistSession: false,
            },
        }
    )
}
