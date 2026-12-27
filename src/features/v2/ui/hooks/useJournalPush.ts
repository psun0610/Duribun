import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PushState } from '../../pushClient'
import type { Result } from '../../types'
import type { Api, Session } from '../types/ui.types'
import { PUSH_COPY } from '../const/push.const'
import { newActivities, reconcileReads } from '../utils/push.utils'

export const useJournalPush = (
    client: Api['push'], state: Result | undefined, revision: number, updates: Session['updates']
) => {
    const scope = client && state?.ok && state.coupleId
        ? [state.coupleId, state.self?.id, state.status].join(':') : ''
    const [snapshot, setSnapshot] = useState<{scope: string; value: PushState}>()
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const sequence = useRef(0)
    const writing = useRef(false)
    const reading = useRef(new Set<string>())
    const confirmed = useRef(new Set<string>())
    const value = snapshot?.scope === scope ? snapshot.value : undefined
    const fresh = useMemo(() => newActivities(value?.unread), [value])

    const reload = useCallback(async () => {
        if (!scope || !client || writing.current || document.hidden) return
        const request = ++sequence.current
        confirmed.current.clear()
        try {
            const next = await client.getPushState()
            if (request !== sequence.current) return
            setSnapshot({scope, value: reconcileReads(next, confirmed.current)})
            setError(error => next.permission === 'default' && error === PUSH_COPY.dismissed ? error : '')
        } catch {
            if (request === sequence.current) setError(PUSH_COPY.loadError)
        }
    }, [client, scope])

    useEffect(() => {
        const token = sequence
        const seen = reading.current
        document.addEventListener('visibilitychange', reload)
        window.addEventListener('focus', reload)
        return () => {
            token.current++
            seen.clear()
            document.removeEventListener('visibilitychange', reload)
            window.removeEventListener('focus', reload)
        }
    }, [reload])

    // Include remote updates even when the surrounding page remains open.
    useEffect(() => {
        if (!scope) return
        const timer = window.setTimeout(reload, 80)
        return () => window.clearTimeout(timer)
    }, [scope, reload, revision, updates, state?.pair?.revision])

    const save = async (enabled: boolean, kinds: number[]) => {
        if (writing.current || !client || !scope) return
        writing.current = true
        const request = ++sequence.current
        confirmed.current.clear()
        setSaving(true)
        setError('')
        try {
            // Permission requests must begin during the initiating tap.
            const next = await client.savePushSettings(enabled, kinds)
            if (request !== sequence.current) return
            setSnapshot({scope, value: reconcileReads(next, confirmed.current)})
            if (enabled && next.permission === 'default') setError(PUSH_COPY.dismissed)
        } catch {
            if (request === sequence.current) setError(PUSH_COPY.saveError)
        } finally {
            writing.current = false
            setSaving(false)
        }
    }

    const read = useCallback(async (id: string) => {
        if (!client || !scope || document.hidden || reading.current.has(id)) return
        reading.current.add(id)
        try {
            await client.markPushRead([id])
            confirmed.current.add(id)
            setSnapshot(current => current?.scope === scope ? {scope, value: {
                ...current.value, unread: current.value.unread.filter(item => item.id !== id),
            }} : current)
        } finally {
            reading.current.delete(id)
        }
    }, [client, scope])

    return client && scope ? {value, error, saving, fresh, reload, save, read} : undefined
}
