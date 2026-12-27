'use client'

export type PushItem = { id: string; kind: number; target: string | null; revision?: number | null }
export type PushState = {
    enabled: boolean
    kinds: number[]
    unread: PushItem[]
    subscribed: boolean
    permission: NotificationPermission | 'unsupported'
}
type State = Pick<PushState, 'enabled' | 'kinds' | 'unread'> & { deviceId?: string | null }
const permission = (): PushState['permission'] =>
    typeof window !== 'undefined' && 'Notification' in window && 'PushManager' in window &&
    'serviceWorker' in navigator && window.isSecureContext ? Notification.permission : 'unsupported'

const request = async <T>(action: string, input: object = {}): Promise<T> => {
    const result = await fetch('/api/push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, input }), cache: 'no-store',
        signal: AbortSignal.timeout(10000),
    })
    if (!result.ok) throw new Error('push unavailable')
    return result.json()
}

async function bounded<T>(task: Promise<T>): Promise<T> {
    let timeout: ReturnType<typeof setTimeout> | undefined
    try {
        return await Promise.race([task, new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(new Error('push timeout')), 15000)
        })])
    } finally {
        clearTimeout(timeout)
    }
}

const current = async () => {
    if (permission() === 'unsupported') return null
    const reg = await navigator.serviceWorker.getRegistration('/')
    return await reg?.pushManager.getSubscription() ?? null
}
const format = (data: State): PushState => ({
    enabled: data.enabled, kinds: data.kinds, unread: data.unread,
    permission: permission(), subscribed: Boolean(data.deviceId) && permission() === 'granted',
})
const clear = async (sub: PushSubscription | null) => {
    const reg = await navigator.serviceWorker.getRegistration('/')
    const notifications = await reg?.getNotifications()
    notifications?.forEach(n => n.close())
    if (!sub) return
    await Promise.allSettled([
        sub.unsubscribe(),
        request('unsubscribe', { endpoint: sub.endpoint }),
    ])
}

export async function getPushState(): Promise<PushState> {
    const sub = await current().catch(() => null)
    const data = await request<State>('state', sub ? { endpoint: sub.endpoint } : {})
    // Never transfer a previous user's permission to a different account.
    if (sub && (!data.deviceId || !data.enabled || permission() !== 'granted')) {
        await clear(sub).catch(() => {})
        data.deviceId = null
    }
    return format(data)
}

export async function savePushSettings(enabled: boolean, kinds: number[]): Promise<PushState> {
    const previous = permission()
    if (enabled && previous === 'default') await Notification.requestPermission()
    if (!enabled) {
        const state = await request<State>('settings', { enabled, kinds })
        await detachPush()
        return format(state)
    }
    if (permission() !== 'granted') return getPushState()
    await bounded(navigator.serviceWorker.register('/push-sw.js', { scope: '/', updateViaCache: 'none' }))
    const reg = await bounded(navigator.serviceWorker.ready)
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
        const { key } = await request<{key: string}>('key')
        sub = await bounded(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }))
    }
    const { endpoint, keys } = sub.toJSON()
    if (!endpoint || !keys) throw new Error('push registration')
    const { id } = await request<{ id: string }>('subscribe', { endpoint, p256dh: keys.p256dh, auth: keys.auth })
    const state = await request<State>('settings', { enabled, kinds, endpoint })
    if (!id || state.deviceId !== id) throw new Error('push registration')
    return format(state)
}

export async function detachPush(): Promise<void> {
    if (!('serviceWorker' in navigator)) return
    await current().then(clear).catch(() => {})
}

export async function markPushRead(ids: string[]): Promise<void> {
    for (let i = 0; i < ids.length; i += 100) await request('read', { ids: ids.slice(i, i + 100) })
}

export async function viewAnniversary(active: boolean): Promise<void> {
    await request('view', { kind: 6, active })
}

export async function openPush(id: string): Promise<{kind: number; targets: string[]} | null> {
    const item = await request<{kind?: number; targets?: string[]}>('open', { id })
    return item?.kind ? { kind: item.kind, targets: item.targets ?? [] } : null
}
