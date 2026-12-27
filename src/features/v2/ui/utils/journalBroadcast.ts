import type { RealtimeChannel } from '@supabase/supabase-js'

import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import { releaseHint } from './idleRelease'

export type ChangeKind = 'state' | 'places' | 'reviews' | 'picks'
export type JournalEvent =
    | { kind: ChangeKind; id?: string; delivery?: string; revision?: never }
    | { kind: 'state'; revision: number; id?: never; delivery?: never }
    | { kind: 'applied'; revision: number; id?: never; delivery?: never }
    | { kind: 'applied'; delivery: string; id?: never; revision?: never }

const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const isDelivery = (value:unknown):value is string => typeof value==='string' && /^[0-9a-f]{64}$/.test(value)
const readRevision = (payload:unknown) => {
    if (!payload || typeof payload !== 'object' || !('revision' in payload)) return
    const {revision}=payload
    if (typeof revision==='number' && Number.isSafeInteger(revision) && revision>0) return revision
}

// Broadcasts only invalidate data. Never forward record contents from a message.
const readEvent = (payload: unknown): JournalEvent | undefined => {
    if (!payload || typeof payload !== 'object' || !('kind' in payload)) return
    const {kind} = payload
    if (kind !== 'state' && kind !== 'places' && kind !== 'reviews' && kind !== 'picks') return
    if ('revision' in payload) {
        const revision=readRevision(payload)
        if (kind==='state' && revision!==undefined && !('delivery' in payload)) return {kind,revision}
        return
    }
    const event:JournalEvent={kind}
    if ('delivery' in payload) {
        if (!isDelivery(payload.delivery)) return
        event.delivery=payload.delivery
    }
    if ('id' in payload && payload.id!=null) {
        if (typeof payload.id!=='string' || !UUID.test(payload.id)) return
        event.id=payload.id.toLowerCase()
    }
    return event
}

// The browser client reuses channels by topic. A remount must wait for the old leave.
const leaving = new Map<string, Promise<void>>()
const active = new Map<string, () => void>()

export function subscribeJournal(
    coupleId: string,
    onEvent: (event: JournalEvent) => void,
    onStatus: (connected: boolean) => void
): () => void {
    let client: ReturnType<typeof createBrowserSupabaseClient>
    try {
        if (!UUID.test(coupleId)) throw new Error('Invalid couple ID')
        client = createBrowserSupabaseClient()
    } catch {
        onStatus(false)
        return () => {}
    }
    const topic = 'journal:' + coupleId.toLowerCase()
    active.get(topic)?.()
    let channel: RealtimeChannel | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    let delay = 1000
    let stopped = false
    let owner: string | undefined
    const leave = () => {
        const previous = channel
        channel = undefined
        if (!previous) return
        const removal = client.removeChannel(previous).then(status => {
            if (status !== 'ok') previous.teardown()
        }, () => previous.teardown()).finally(() => {
            if (leaving.get(topic) === removal) leaving.delete(topic)
        })
        leaving.set(topic, removal)
    }
    const stop = () => {
        if (stopped) return
        stopped = true
        clearTimeout(timer)
        active.delete(topic)
        subscription.unsubscribe()
        leave()
    }
    const {data:{subscription}} = client.auth.onAuthStateChange((event, session) => {
        if (stopped) return
        if (event === 'SIGNED_OUT' || (owner && session && session.user.id !== owner)) {
            stop()
            onStatus(false)
            if (typeof window !== 'undefined') window.location.reload()
        }
    })
    const retry = () => {
        if (stopped) return
        leave()
        timer = setTimeout(connect, delay)
        delay = Math.min(delay * 2, 30_000)
        onStatus(false)
    }
    async function connect() {
        try {
            await leaving.get(topic)
            if (stopped) return
            const {data:{session}, error} = await client.auth.getSession()
            if (stopped) return
            if (error || !session?.access_token) return retry()
            if (owner && session.user.id !== owner) {
                stop()
                onStatus(false)
                return
            }
            owner = session.user.id
            // Use the SDK's session callback for refreshed tokens and reconnects.
            await client.realtime.setAuth()
            if (stopped) return
            const next = client.channel(topic, {config:{private:true}})
            channel = next
            next.on('broadcast', {event:'changed'}, ({payload}) => {
                if (channel !== next) return
                const event = readEvent(payload)
                if (event) onEvent(event)
            }).on('broadcast', {event:'applied'}, ({payload}) => {
                if (channel !== next) return
                if (payload && typeof payload==='object' && 'delivery' in payload) {
                    if (!('revision' in payload) && isDelivery(payload.delivery)) {
                        onEvent({kind:'applied',delivery:payload.delivery})
                    }
                    return
                }
                const revision=readRevision(payload)
                if (revision!==undefined) onEvent({kind:'applied',revision})
            }).on('broadcast', {event:'release'}, () => {
                if (channel===next && typeof window!=='undefined') window.dispatchEvent(new Event(releaseHint))
            }).subscribe(status => {
                if (channel !== next) return
                if (status !== 'SUBSCRIBED') return retry()
                delay = 1000
                onStatus(true)
            })
        } catch {
            retry()
        }
    }
    active.set(topic, stop)
    void connect()
    return stop
}
