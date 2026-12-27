import { NextResponse, type NextRequest } from 'next/server'

import { getEnv } from '@/lib/env'
import { safePath } from '@/features/v2/image'
import { thumbnailPath } from '@/features/v2/photos'
import { createAdminSupabaseClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

/**
 * 유예 기간이 만료된 연결 해제 대기 커플을 삭제합니다.
 * docs/product-decisions.md의 "7일 후 커플 데이터 삭제"를 실제로 수행하는 유일한 경로입니다.
 *
 * Vercel Cron이 `Authorization: Bearer $CRON_SECRET` 헤더로 호출합니다.
 * CRON_SECRET이 설정되지 않았다면 열린 엔드포인트가 되지 않도록 거부합니다.
 */
export const GET = async (request: NextRequest) => {
    let cronSecret: string

    try {
        cronSecret = getEnv('CRON_SECRET')
    } catch {
        console.error('CRON_SECRET is not configured; cleanup endpoint disabled')

        return NextResponse.json(
            { error: 'Cleanup endpoint is not configured' },
            { status: 503 }
        )
    }

    if (request.headers.get('authorization') !== `Bearer ${cronSecret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    try {
        const supabase = createAdminSupabaseClient()
        const bucket = supabase.storage.from('review-photos')
        let removed: string[] = []
        for (let pass = 0; pass <= 20; pass++) {
            // The RPC owns the durable queue. Only acknowledge successful batches.
            const { data, error } = await supabase.rpc('v2_cleanup', { p_removed: removed })
            if (error || !data || typeof data !== 'object' || !('paths' in data) ||
                !Array.isArray(data.paths)) throw new Error('queue')
            if (pass === 0 && 'overdue' in data && Number(data.overdue) > 0) {
                console.error('Couple cleanup exceeded 24 hours', Number(data.overdue))
            }
            if (!data.paths.length) return NextResponse.json({ ok: true })
            if (pass === 20) break
            const batch = data.paths.slice(0, 100)
            if (!batch.every((path): path is string =>
                typeof path === 'string' && safePath(path))) throw new Error('path')
            // The queue tracks originals. Keep each original until derivative
            // removal succeeds so a failed cleanup can retry the same paths.
            const thumbnails = batch.map(thumbnailPath).filter((path): path is string => !!path)
            if (thumbnails.length && (await bucket.remove(thumbnails)).error) throw new Error('storage')
            const deletion = await bucket.remove(batch)
            if (deletion.error) throw new Error('storage')
            removed = batch
        }
        throw new Error('backlog')
    } catch {
        console.error('Couple cleanup incomplete. Retry the scheduled job.')
        return NextResponse.json({ error: 'Cleanup failed' }, { status: 500 })
    }
}
