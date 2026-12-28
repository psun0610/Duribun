'use client'

import { androidInstallation, androidPermission, markAndroidGranted } from '@/lib/androidPush'
import { ALL_PUSH_KINDS } from './ui/const/push.const'
import { documentExit } from './ui/utils/documentExit'

export type PushItem = { id: string; kind: number; target: string | null; revision?: number | null }
export type PushState = {
    enabled: boolean
    kinds: number[]
    unread: PushItem[]
    subscribed: boolean
    permission: NotificationPermission | 'unsupported'
    android?: { userId: string; bound: boolean; canPair: boolean }
}
type State = Pick<PushState, 'enabled' | 'kinds' | 'unread'> & {
    deviceId?: string | null
    userId?: string
    native?: boolean
    available?: boolean
}
const permission = (): PushState['permission'] =>
    typeof window !== 'undefined' && 'Notification' in window && 'PushManager' in window &&
    'serviceWorker' in navigator && window.isSecureContext ? Notification.permission : 'unsupported'

const request = async <T>(action: string, input: object = {}, signal?: AbortSignal): Promise<T> => {
    const result = await fetch('/api/push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, input }), cache: 'no-store',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10000)]) : AbortSignal.timeout(10000),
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
// A legacy device may still remember 05. Its unread candidates remain in the app.
const selectedKinds = (items: number[]) => ALL_PUSH_KINDS.filter(id => items.includes(id))
const format = (data: State): PushState => {
    const {unread, userId, native} = data
    const kinds = selectedKinds(data.kinds)
    const enabled = data.enabled && kinds.length > 0
    const canPair = Boolean(androidInstallation() && data.available)
    const android = userId && (native || canPair) ? {userId, bound: !!native, canPair} : undefined
    const hasWeb = !native && !!data.deviceId && permission() === 'granted'
    const grant = canPair && !hasWeb ? androidPermission() : native ? 'granted' : permission()
    return {
        enabled, kinds, unread, android, permission: grant,
        subscribed: Boolean(data.deviceId) && grant === 'granted',
    }
}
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
    const exit = documentExit()
    if (exit && !await exit) throw new DOMException('Page left','AbortError')
    const installation = androidInstallation()
    const data = await request<State>('state', {
        ...(installation && {installation}),
        ...(sub && {endpoint: sub.endpoint}),
    })
    // Never transfer a previous user's permission to a different account.
    if (sub && (data.native || !data.deviceId || !data.enabled || permission() !== 'granted')) {
        await clear(sub).catch(() => {})
        if (!data.native) data.deviceId = null
    }
    return format(data)
}

const PAIRING_LIFETIME = 110_000
const RETURN_GRACE = 5000
const RETRY_AFTER = 800
let pairing: AbortController | undefined

export class AndroidPushUnavailable extends Error {}

const enableAndroid = async (userId: string, kinds: number[], signal?: AbortSignal): Promise<PushState> => {
    const installation = androidInstallation()
    if (!installation || pairing || signal?.aborted) throw new AndroidPushUnavailable()
    const nonce = crypto.randomUUID()
    const pending = new AbortController()
    pairing = pending
    const cancel = () => pending.abort()
    const expires = Date.now() + PAIRING_LIFETIME
    let deadline = Date.now() + RETURN_GRACE
    const refocus = () => { deadline = Date.now() + RETURN_GRACE }
    signal?.addEventListener('abort', cancel)
    window.addEventListener('pagehide', cancel)
    document.addEventListener('visibilitychange', refocus)
    window.addEventListener('focus', refocus)
    try {
        // Chrome only permits external intents synchronously from a user gesture.
        window.location.assign('intent://enable/' + nonce +
            '#Intent;scheme=duribun-push;package=app.duribun.preview;end')
        const sub = await current()
        while (!pending.signal.aborted && Date.now() < expires) {
            await new Promise(resolve => setTimeout(resolve, RETRY_AFTER))
            if (pending.signal.aborted || Date.now() >= expires) break
            if (document.hidden) continue
            const state = await request<State | {pending:true}>('nativeSubscribe', {
                installation, userId, nonce, kinds, ...(sub && {endpoint: sub.endpoint}),
            }, pending.signal)
            if ('pending' in state) {
                if (Date.now() >= deadline) break
                continue
            }
            if (pending.signal.aborted || state.userId !== userId || !state.native ||
                !state.enabled || !state.deviceId) break
            markAndroidGranted()
            // The server atomically replaced this endpoint. Drop the local subscription last.
            if (sub) await clear(sub).catch(() => {})
            return format(state)
        }
    } catch {
        // Cancellation, a missing app or a denied permission never opt into browser alerts.
    } finally {
        if (pairing === pending) pairing = undefined
        signal?.removeEventListener('abort', cancel)
        window.removeEventListener('pagehide', cancel)
        document.removeEventListener('visibilitychange', refocus)
        window.removeEventListener('focus', refocus)
    }
    throw new AndroidPushUnavailable()
}

export async function savePushSettings(
    requested: boolean, selection: number[], value?: PushState, migrate = false, signal?: AbortSignal
): Promise<PushState> {
    const kinds = selectedKinds(selection)
    const enabled = requested && kinds.length > 0
    const android = value?.android
    const needsConsent = value && ((!value.subscribed && !android?.bound) || value.permission !== 'granted')
    if (enabled && android?.canPair && (migrate || needsConsent)) {
        return enableAndroid(android.userId, kinds, signal)
    }
    if (android?.bound) {
        const state = await request<State>('nativeSettings', {enabled, kinds, userId: android.userId})
        if (!state.native || state.userId !== android.userId) throw new Error('push unavailable')
        return format(state)
    }
    const previous = permission()
    if (enabled && previous === 'default') await Notification.requestPermission()
    if (!enabled) {
        const state = await request<State>('settings', { enabled, kinds })
        await detachPush()
        return android ? getPushState() : format(state)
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
    return {...format(state), android}
}

export async function detachPush(): Promise<void> {
    pairing?.abort()
    await Promise.allSettled([
        request('nativeDetach'),
        current().then(clear),
    ])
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
