import { useSyncExternalStore } from 'react'

import type { SnackLink, SnackResult } from '../types/snackBridge.types'

declare global {
    interface Window { __duribunSnack?: SnackLink }
}

const CHANNEL = 'duribun-snack-v1'
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/
const LAUNCH_TIMEOUT = 12000
const WATCH_TIMEOUT = 300000
const RETURN_TIMEOUT = 3500
const subscribers = new Set<() => void>()
let active: SnackLink | undefined
let ticket = ''
let pending: { id: string; finish: (status: SnackResult) => void } | undefined

const publish = () => subscribers.forEach(notify => notify())
const receive = (data: unknown) => {
    if (typeof data !== 'string') return
    const [channel, id, status, extra] = data.split(':')
    if (channel !== CHANNEL || extra !== undefined) return
    if (id === 'ready' && UUID.test(status)) {
        ticket = status
        publish()
    } else if (pending && pending.id === id &&
        (status === 'cancelled' || status === 'error' || status === 'unavailable' || status === 'earned')) {
        pending.finish(status)
    }
}

const connect = () => {
    const next = window.__duribunSnack
    if (!next || active === next) return
    pending?.finish('cancelled')
    active?.port.close()
    active = next
    ticket = ''
    next.port.onmessage = e => {
        if (active === next) receive(e.data)
    }
    receive(next.hello)
    publish()
}

const subscribe = (notify: () => void) => {
    subscribers.add(notify)
    window.addEventListener('duribun-snack', connect)
    connect()
    return () => {
        subscribers.delete(notify)
        if (!subscribers.size) window.removeEventListener('duribun-snack', connect)
    }
}

export const useSnackBridge = () => useSyncExternalStore(subscribe, () => Boolean(ticket), () => false)

// Start directly inside the user's tap. Never forward user, couple or session data.
export const playSnackAd = (signal: AbortSignal): Promise<SnackResult> => {
    if (signal.aborted) return Promise.resolve('cancelled')
    if (!active || !ticket || pending || document.hidden) return Promise.resolve('unavailable')
    const id = crypto.randomUUID()
    return new Promise(resolve => {
        let result: SnackResult | undefined
        let timeout: number
        const finish = (status: SnackResult) => {
            if (pending?.id !== id) return
            if (status === 'earned' && document.hidden) {
                result = status
                return
            }
            pending = undefined
            window.clearTimeout(timeout)
            signal.removeEventListener('abort', cancel)
            document.removeEventListener('visibilitychange', visibility)
            window.removeEventListener('pagehide', cancel)
            resolve(status)
        }
        const cancel = () => finish('cancelled')
        const wait = (ms: number) => {
            window.clearTimeout(timeout)
            timeout = window.setTimeout(() => finish('unavailable'), ms)
        }
        const visibility = () => {
            if (document.hidden) wait(WATCH_TIMEOUT)
            else if (result) finish(result)
            else wait(RETURN_TIMEOUT)
        }
        pending = { id, finish }
        signal.addEventListener('abort', cancel, {once:true})
        window.addEventListener('pagehide', cancel, {once:true})
        document.addEventListener('visibilitychange', visibility)
        wait(LAUNCH_TIMEOUT)
        try {
            window.location.assign('intent://reward/' + ticket + '/' + id +
                '#Intent;scheme=duribun-snack;package=app.duribun.preview;end')
        } catch {
            finish('error')
        }
    })
}
