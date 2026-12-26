import type { Session } from '../types/ui.types'
import type { JournalEvent, subscribeJournal } from './journalBroadcast'

type Updates = NonNullable<Session['updates']>

export function invalidate(current:Updates, events:JournalEvent[]):Updates {
    const details = new Map(current.details)
    const next = {...current,details}
    const stamp = Math.max(current.visited,current.candidate,current.all) + 1
    for (const event of events) {
        if (event.kind !== 'picks') next.visited = stamp
        if (event.kind !== 'reviews') next.candidate = stamp
        if (event.kind === 'places' || !event.id || details.size >= 128) {
            next.all = stamp
            details.clear()
        } else details.set(event.id,stamp)
    }
    return next
}

// Push contains no review data. Every read still goes through the authorized RPC.
export function watchJournal(subscribe:typeof subscribeJournal, coupleId:string,
    refresh:()=>Promise<void>, update:(events:JournalEvent[])=>void) {
    let stop: (()=>void) | undefined
    let fallback:ReturnType<typeof setTimeout> | undefined
    let flush:ReturnType<typeof setTimeout> | undefined
    let connected = false
    let generation = 0
    const changes:JournalEvent[] = []
    const close = () => {
        generation++
        clearTimeout(fallback)
        clearTimeout(flush)
        changes.length = 0
        connected = false
        stop?.()
        stop = undefined
    }
    const open = () => {
        close()
        if (document.hidden) return
        const active = generation
        const retry = () => {
            clearTimeout(fallback)
            fallback = setTimeout(async () => {
                if (active !== generation || connected || document.hidden) return
                await refresh()
                if (active === generation && !connected) retry()
            }, 30000)
        }
        retry()
        stop = subscribe(coupleId, event => {
            if (active !== generation) return
            if (event.kind === 'state') {
                void refresh()
                return
            }
            changes.push(event)
            clearTimeout(flush)
            flush = setTimeout(() => update(changes.splice(0)), 120)
        }, ready => {
            if (active !== generation) return
            if (!ready && connected) retry()
            connected = ready
            if (!ready) return
            clearTimeout(fallback)
            // Close the gap between the initial snapshot and subscribing, also after a reconnect.
            void refresh()
        })
    }
    open()
    document.addEventListener('visibilitychange',open)
    window.addEventListener('online',open)
    return () => {
        document.removeEventListener('visibilitychange',open)
        window.removeEventListener('online',open)
        close()
    }
}
