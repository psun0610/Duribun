import type { Input, Result } from '@/features/v2/types'

type Run = typeof import('@/features/v2/actions').runV2

export const inviteValue = (mode: 'join' | 'create', raw: string) => {
    const value = raw.trim()
    if (mode === 'join') return /^[a-zA-Z0-9]{6}$/.test(value) ? value.toUpperCase() : ''
    return [...value].length <= 20 ? value : ''
}

export const resolveMembership = async (
    run: Run,
    action?: 'create' | 'join' | 'cancelInvite',
    payload: Input = {}
) => {
    // Cancellation and a partner joining can cross. The latest membership wins,
    // even if the mutation response was lost after the database committed.
    let change: Result | undefined
    let joined: string | undefined
    if (action) {
        const requestId = crypto.randomUUID()
        change = await run(action, { ...payload, requestId })
            .catch(() => ({ ok: false, error: 'unavailable' }))
        if (action === 'join' && change.ok) joined = requestId
    }
    const latest = await run('state')
    return { change, latest, joined: latest.ok && latest.status === 'active' ? joined : undefined }
}
