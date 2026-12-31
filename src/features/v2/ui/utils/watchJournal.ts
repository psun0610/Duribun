import type { Session } from '../types/ui.types'
import type { ChangeKind, JournalEvent, subscribeJournal } from './journalBroadcast'

type Updates = NonNullable<Session['updates']>

// A successful local mutation must be visible before using the next version
// or photo set. Remote invalidations can replace the read, but cannot unlock it.
export function invalidateLocal(current:Updates, event:JournalEvent & {id:string}, epoch:number):Updates {
    const next = invalidate(current,[event],epoch)
    next.local = {
        id:event.id, stamp:Math.max(next.visited,next.candidate),
        visited:next.visited !== current.visited ? next.visited : current.local?.visited,
        candidate:next.candidate !== current.candidate ? next.candidate : current.local?.candidate,
    }
    return next
}

export const awaitingLocal = (rendered?:number, required?:number) => (rendered ?? 0) < (required ?? 0)

export function invalidate(current:Updates, events:JournalEvent[], epoch = 0):Updates {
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
    const patches = {...current.patches}
    for (const kind of ['visited','candidate'] as const) {
        if (next[kind] === current[kind]) continue
        const changes = events.filter(event => event.kind !== (kind === 'visited' ? 'picks' : 'reviews'))
        const ids = [...new Set(changes.map(event => event.id ?? ''))]
        if (!ids.includes('') && ids.length <= 20) patches[kind] = {from:current[kind], ids, epoch}
        else delete patches[kind]
    }
    if (patches.visited || patches.candidate) next.patches = patches
    else delete next.patches
    return next
}

// Push contains no review data. Every read still goes through the authorized RPC.
export function watchJournal(subscribe:typeof subscribeJournal, coupleId:string,
    refresh:()=>Promise<void>, update:(events:JournalEvent[])=>void,
    signal?:(kind:'state'|'applied', revision:number)=>void,
    deliver?:(kind:ChangeKind|'applied', delivery:string, id?:string)=>void) {
    let stop: (()=>void) | undefined
    let flush:ReturnType<typeof setTimeout> | undefined
    let connected = false
    let offline = false
    let gap = false
    let generation = 0
    const changes:JournalEvent[] = []
    const deferred:JournalEvent[] = []
    const close = () => {
        generation++
        clearTimeout(flush)
        changes.length = 0
        deferred.length = 0
        connected = false
        stop?.()
        stop = undefined
    }
    const drain = () => {
        if (!document.hidden && !offline && changes.length) update(changes.splice(0))
    }
    let replay:()=>void
    const open = (resume=false) => {
        close()
        if (document.hidden || offline) return
        const active = generation
        let awaitingResume=resume
        const receive = (event:JournalEvent) => {
            if (active !== generation || offline) return
            // Delivery handlers (notably wardrobe) cannot read in the background.
            if (document.hidden && event.kind !== 'applied' && (event.delivery || event.kind === 'state')) {
                if (deferred.length < 128) deferred.push(event)
                else gap = true
                return
            }
            if (deliver && event.delivery!==undefined) {
                deliver(event.kind,event.delivery,event.id)
                return
            }
            if (event.kind === 'applied') {
                if (event.revision!==undefined) signal?.('applied',event.revision)
                return
            }
            if (event.kind === 'state') {
                if (signal && event.revision!==undefined) signal('state',event.revision)
                else void refresh()
                return
            }
            if (document.hidden && changes.length >= 128) {
                changes.length = 0
                gap = true
            }
            changes.push(event)
            clearTimeout(flush)
            if (!document.hidden) flush = setTimeout(drain, 120)
        }
        replay = () => deferred.splice(0).forEach(receive)
        stop = subscribe(coupleId, receive, ready => {
            if (active !== generation) return
            // A resumed tab can still use HTTP when its socket cannot subscribe.
            if (!ready && awaitingResume && !document.hidden && !offline) void refresh()
            awaitingResume=false
            if (ready===connected) return
            connected = ready
            if (!ready) return
            if (document.hidden || offline) {
                gap = true
                return
            }
            // Close the gap between the initial snapshot and subscribing, also after a reconnect.
            void refresh()
        })
    }
    // Visibility alone is not a disconnect. Keep the authenticated channel
    // and drain only changes that arrived while the page was out of view.
    const visible = () => {
        if (document.hidden || offline) return
        if (!stop) return open(true)
        if (gap || !connected) {
            gap = false
            changes.length = 0
            void refresh()
        } else drain()
        replay()
    }
    const lost = () => { offline = true }
    const online = () => {
        if (!offline && connected) return
        offline = false
        gap = false
        open(true)
    }
    open()
    document.addEventListener('visibilitychange',visible)
    window.addEventListener('offline',lost)
    window.addEventListener('online',online)
    return () => {
        document.removeEventListener('visibilitychange',visible)
        window.removeEventListener('offline',lost)
        window.removeEventListener('online',online)
        close()
    }
}
