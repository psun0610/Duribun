import { androidInstallation, androidPermission } from '@/lib/androidPush'
import { createScreenReads } from '../utils/screenReads'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AndroidPushUnavailable, type PushState } from '../../pushClient'
import type { Result } from '../../types'
import type { Api, Session } from '../types/ui.types'
import { PUSH_COPY } from '../const/push.const'
import { newActivities, reconcileReads } from '../utils/push.utils'

const devicePermission = () => [
    'Notification' in window ? Notification.permission : 'unsupported',
    androidPermission(), androidInstallation()
].join(':')

export const useJournalPush = (
    client: Api['push'], state: Result | undefined, revision: number, updates: Session['updates']
) => {
    const scope = client && state?.ok && state.coupleId
        ? [state.coupleId, state.self?.id, state.status].join(':') : ''
    const [snapshot, setSnapshot] = useState<{scope: string; value: PushState}>()
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    const sequence = useRef(0)
    const writing = useRef<AbortController | null>(null)
    const reading = useRef(new Map<string,Promise<void>>())
    const confirmed = useRef(new Set<string>())
    const value = snapshot?.scope === scope ? snapshot.value : undefined
    const fresh = useMemo(() => newActivities(value?.unread), [value])

    const deferred = useRef(false)
    const reload = useCallback(async () => {
        if (!scope || !client || writing.current) return
        deferred.current=document.hidden
        if (deferred.current) return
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
        const controller = writing
        let permission=devicePermission()
        const resume=()=>{
            if (document.hidden) return
            const next=devicePermission()
            if (next!==permission || deferred.current) void reload()
            permission=next
        }
        document.addEventListener('visibilitychange', resume)
        window.addEventListener('focus', resume)
        return () => {
            token.current++
            controller.current?.abort()
            controller.current = null
            seen.clear()
            document.removeEventListener('visibilitychange', resume)
            window.removeEventListener('focus', resume)
        }
    }, [reload])

    // Include remote updates even when the surrounding page remains open.
    useEffect(() => {
        if (!scope) return
        const timer = window.setTimeout(reload, 80)
        return () => window.clearTimeout(timer)
    }, [scope, reload, revision, updates, state?.pair?.revision])

    const save = async (enabled: boolean, kinds: number[], migrate = false) => {
        if (writing.current || !client || !scope) return
        const controller = new AbortController()
        writing.current = controller
        const request = ++sequence.current
        confirmed.current.clear()
        setSaving(true)
        setError('')
        try {
            // Permission requests must begin during the initiating tap.
            const next = await client.savePushSettings(enabled, kinds, value, migrate, controller.signal)
            if (request !== sequence.current) return
            setSnapshot({scope, value: reconcileReads(next, confirmed.current)})
            if (enabled && next.permission === 'default') setError(PUSH_COPY.dismissed)
        } catch (cause) {
            if (request !== sequence.current) return
            if (!(cause instanceof AndroidPushUnavailable)) return setError(PUSH_COPY.saveError)
            if (!migrate) return setError(PUSH_COPY.androidRetry)
            // A lost response could hide a successful transfer. Check both providers before promising fallback.
            const current = await client.getPushState().catch(() => null)
            if (request !== sequence.current) return
            if (!current || current.android?.userId !== value?.android?.userId) return setError(PUSH_COPY.loadError)
            setSnapshot({scope, value: reconcileReads(current, confirmed.current)})
            if (!current.enabled || !current.subscribed) setError(PUSH_COPY.androidRetry)
            else if (!current.android?.bound) setError(PUSH_COPY.webRetained)
        } finally {
            if (writing.current === controller) writing.current = null
            if (!writing.current) setSaving(false)
        }
    }

    const screens=useMemo(()=>scope ? createScreenReads() : undefined,[scope])
    const read = useCallback(async (ids:string[]) => {
        if (!client || !scope || document.hidden) return
        const requests=reading.current
        const batch=ids.filter(id=>!requests.has(id) && !confirmed.current.has(id))
        if(!batch.length)return
        const request=client.markPushRead(batch).then(()=>{
            if (requests.get(batch[0])!==request) return
            const done=new Set(batch)
            for(const id of done)confirmed.current.add(id)
            setSnapshot(current => current?.scope === scope ? {scope, value: {
                ...current.value, unread: current.value.unread.filter(item => !done.has(item.id)),
            }} : current)
        }).finally(()=>{
            for(const id of batch)if(requests.get(id)===request)requests.delete(id)
        })
        for(const id of batch)requests.set(id,request)
        return request
    }, [client, scope])

    return client && scope && screens ? {value, error, saving, fresh, reload, save, read, screens} : undefined
}
