import { localAvatars } from './avatar/privateAvatar'
import { createServerSupabaseClient, getServerUserId } from '@/lib/supabase/server'
import type { Json } from '@/types/database'
import { roomItems, type Action, type Input, type Result } from './types'

export const failure = (error = 'unavailable'): Result => ({ ok: false, error })
export const isId = (value: unknown): value is string =>
    typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(value)

export const journalCaller = (client: Awaited<ReturnType<typeof createServerSupabaseClient>>) => {
    return async function call(
        action: Action | 'photo' | 'stagePhoto' | 'addPhoto',
        input: Input = {}
    ): Promise<Result> {
        const { data, error } = await client.rpc('v2', {
            p_action: action,
            p_input: input as Json,
        })
        if (error || !data || typeof data !== 'object' || !('ok' in data)) {
            return failure()
        }
        const result = data as Result
        if (action==='state') localAvatars(result)
        const birthdays = result.pair?.birthDays
        if (birthdays && result.status==='active' && result.self && result.partner) {
            result.self.birthMonthDay=birthdays.self
            result.partner.birthMonthDay=birthdays.partner
        }
        // The database keeps the original item field safe for earlier servers.
        if (result.growth && 'roomItem' in result.growth) {
            const { roomItem, ...growth } = result.growth
            const item = roomItems.find(value => value === roomItem)
            result.growth = item ? { ...growth, item } : growth
        }
        return result
    }
}

export async function gateway() {
    const client = await createServerSupabaseClient()
    const uid = await getServerUserId(client)
    if (!uid) return null
    return { uid, call:journalCaller(client), client }
}
