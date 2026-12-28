import { createAdminSupabaseClient } from '@/lib/supabase/admin'
import { createServerSupabaseClient, getServerUserId } from '@/lib/supabase/server'
import { approvedEndpoint, displayNotice, type Notice } from '@/features/v2/webPush'
import type { Json } from '@/types/database'
import { detachNative, nativeRequest } from './native'

const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })

export async function POST(req: Request) {
    const invalid = () => reply({}, 400)
    if (req.headers.get('origin') !== new URL(req.url).origin ||
        req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
        Number(req.headers.get('content-length')) > 9000) return invalid()
    const body = await req.json().catch(() => null)
    if (!body || !body.input || typeof body.input !== 'object' || Array.isArray(body.input)) return invalid()
    const {action, input} = body as {action: string; input: Record<string,Json>}
    const db = await createServerSupabaseClient()
    const user = await getServerUserId(db)
    if (!user) {
        if (action === 'nativeDetach') return detachNative()
        return reply({}, 401)
    }
    if (['state','subscribe','nativeState','nativeSubscribe','nativeSettings','nativeDetach'].includes(action)) {
        const response = await nativeRequest(action,input,user,db)
        if (response) return response
    }
    if (action === 'key') {
        const key = process.env.PUSH_VAPID_PUBLIC_KEY?.trim()
        return key ? reply({key}) : reply({}, 503)
    }
    if (action === 'subscribe') {
        if (!approvedEndpoint(input.endpoint)) return invalid()
        const {data, error} = await createAdminSupabaseClient().rpc('push_subscribe', {
            p_recipient: user, p_input: input,
        })
        if (error || !data || typeof data !== 'object' || !('id' in data)) return invalid()
        return reply(data)
    }
    if (action === 'display') {
        const {id, device, endpoint} = input
        if (typeof id !== 'string' || typeof device !== 'string' || !approvedEndpoint(endpoint)) return invalid()
        const [settings, opened] = await Promise.all([
            db.rpc('push_client',{p_action:'state',p_input:{endpoint}}),
            db.rpc('push_client',{p_action:'open',p_input:{id}}),
        ])
        const state = settings.data as {enabled:boolean; deviceId:string; kinds:number[]; unread:{kind:number;target:string|null}[]}|null
        const notice = opened.data as (Notice & { targets:string[] }) | null
        if (!state?.enabled || state.deviceId !== device || !notice?.kind ||
            (notice.kind !== 7 && !state.kinds.includes(notice.kind))) return reply({})
        if (notice.kind <= 3) {
            const remaining = state.unread.filter(e => e.kind === notice.kind &&
                e.target && notice.targets.includes(e.target))
            if (!remaining.length) return reply({})
        }
        const hour = (new Date().getUTCHours() + 9) % 24
        const midnight = notice.kind === 6 && notice.anniversaryToday === true && hour === 0
        if (notice.kind !== 7 && !midnight && (hour < 9 || hour >= 22)) return reply({})
        return reply(displayNotice(notice))
    }
    if (!['settings','state','read','open','view','unsubscribe'].includes(action)) return invalid()
    const {data,error} = await db.rpc('push_client',{p_action: action,p_input: input})
    if (error || !data || typeof data !== 'object' || 'error' in data) return invalid()
    return reply(data)
}
