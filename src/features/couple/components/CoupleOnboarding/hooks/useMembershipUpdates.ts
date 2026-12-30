import { useEffect, useEffectEvent, useRef, type RefObject } from 'react'

import { runV2 } from '@/features/v2/actions'
import type { Result } from '@/features/v2/types'
import { subscribeJournal } from '@/features/v2/ui/utils/journalBroadcast'
import { deliveryKey, journalDelivery } from '@/features/v2/ui/utils/journalDelivery'
import { readSnapshot } from '@/features/v2/ui/utils/snapshot'
import { watchJournal } from '@/features/v2/ui/utils/watchJournal'

interface MembershipUpdates {
    state: Result
    joined?: string
    enabled: boolean
    manual: RefObject<number>
    inFlight: RefObject<boolean>
    apply: (latest: Result) => void
}

export const useMembershipUpdates = ({ state, joined, enabled, manual, inFlight, apply }: MembershipUpdates) => {
    const coupleId = state.coupleId
    const owner = state.self?.id
    const commit = useEffectEvent(apply)
    const pending = useRef(new Set<() => void>())
    const snapshots = useRef(new WeakMap<Result, (() => void)[]>())

    useEffect(() => {
        if (!enabled || !coupleId || !owner) return
        let stopped = false
        let sequence = 0
        const waiting = pending.current
        const refresh = async () => {
            if (stopped || inFlight.current || document.hidden) return
            const operation = manual.current
            const request = ++sequence
            const deliveries = [...waiting]
            // A manual check or cancellation supersedes any earlier background read.
            const current = () => !stopped && !document.hidden && request === sequence && operation === manual.current
            const next = await readSnapshot(() => runV2('state'), current)
            if (!next || !current()) return
            if (next.error === 'unauthorized') return window.location.replace('/login')
            if (next.error === 'forbidden') return window.location.replace('/profile/setup')
            if (!next.ok || !next.status) return
            if (next.status === 'locked' || next.status === 'deleting') return window.location.replace('/app')
            if (next.self?.id !== owner || (next.coupleId && next.coupleId !== coupleId)) return window.location.reload()
            if (next.status === 'active') snapshots.current.set(next, deliveries)
            commit(next)
        }
        const channel = journalDelivery(coupleId, (event, done) => {
            if (event.kind !== 'state') return
            waiting.add(done)
            void refresh()
        })
        const close = watchJournal(subscribeJournal, coupleId, refresh, () => {}, undefined, channel.signal)
        window.addEventListener('focus', refresh)
        if (joined) {
            void deliveryKey(joined).then(key => {
                if (stopped) return
                channel.begin(key)
                channel.finish(key, true)
            }).catch(() => { /* Membership also refreshes on focus and reconnect. */ })
        }
        return () => {
            stopped = true
            window.removeEventListener('focus', refresh)
            close()
            channel.stop()
            waiting.clear()
        }
    }, [coupleId, owner, enabled, joined, manual, inFlight])

    useEffect(() => {
        // Confirm only changes that preceded this committed snapshot.
        for (const done of snapshots.current.get(state) ?? []) {
            if (pending.current.delete(done)) done()
        }
        snapshots.current.delete(state)
    }, [state])
}
