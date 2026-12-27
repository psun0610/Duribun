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
    let generation = 0
    const changes:JournalEvent[] = []
    const close = () => {
        generation++
        clearTimeout(flush)
        changes.length = 0
        connected = false
        stop?.()
        stop = undefined
    }
    const open = (resume?:Event) => {
        close()
        if (document.hidden) return
        const active = generation
        let awaitingResume=!!resume
        stop = subscribe(coupleId, event => {
            if (active !== generation) return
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
            changes.push(event)
            clearTimeout(flush)
            flush = setTimeout(() => update(changes.splice(0)), 120)
        }, ready => {
            if (active !== generation) return
            // A resumed tab can still use HTTP when its socket cannot subscribe.
            if (!ready && awaitingResume) void refresh()
            awaitingResume=false
            if (ready===connected) return
            connected = ready
            if (!ready) return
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
