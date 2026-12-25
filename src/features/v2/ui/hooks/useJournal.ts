import { useCallback, useEffect, useRef, useState } from 'react'

import type { Api, Session } from '../types/ui.types'
import type { Action, Input, Result } from '../../types'
import { sendChange, unavailable } from '../utils/journal.utils'

export const useJournal = (api: Api) => {
    const [state, setState] = useState<Result>()
    const [revision, setRevision] = useState(0)
    const [busy, setBusy] = useState(false)
    const [restored, setRestored] = useState(false)
    const lockedCouple = useRef<string | undefined>(undefined)
    const saving = useRef(false)
    const sequence = useRef(0)
    const uncertain = useRef(new Map<string, string>())
    const readState = useCallback(async (background:boolean) => {
        const current = ++sequence.current
        const next = await api.run('state').catch(unavailable)
        if (current !== sequence.current) return
        if (background && next.error === 'unavailable') return
        if (next.error === 'unauthorized') {
            window.location.replace('/login?next=' + encodeURIComponent(location.pathname))
        }
        if (next.error === 'forbidden') window.location.replace('/profile/setup?next=' + encodeURIComponent(location.pathname))
        if (next.status === 'none' || next.status === 'waiting') window.location.replace('/couple/connect')
        if (next.status === 'locked') lockedCouple.current = next.coupleId
        if (next.status === 'active' && next.coupleId && next.coupleId === lockedCouple.current) {
            setRestored(true)
            lockedCouple.current = undefined
        }
        if (next.status !== 'active') {
            uncertain.current.clear()
            setRestored(false)
        }
        setState(next)
        setRevision(value => value + 1)
    }, [api])
    const refresh = useCallback(() => readState(false), [readState])
    useEffect(() => {
        const counter = sequence
        const resume = () => { if (!document.hidden) void refresh() }
        const hide = () => {
            sequence.current++
            setState(undefined)
        }
        const restore = (event: PageTransitionEvent) => { if (event.persisted) resume() }
        const initial = window.setTimeout(refresh, 0)
        // Keep two visible devices in sync. Do not interrupt in-progress edits or uploads.
        const poll = window.setInterval(() => {
            if (document.hidden || saving.current || document.querySelector('dialog[open] :is(form,input,textarea)')) return
            void readState(true)
        }, 30_000)
        window.addEventListener('pagehide', hide)
        window.addEventListener('pageshow', restore)
        document.addEventListener('visibilitychange', resume)
        return () => {
            window.clearTimeout(initial)
            window.clearInterval(poll)
            counter.current++
            window.removeEventListener('pagehide', hide)
            window.removeEventListener('pageshow', restore)
            document.removeEventListener('visibilitychange', resume)
        }
    }, [refresh,readState])
    useEffect(() => {
        if (state?.status !== 'locked' || !state.now || !state.deleteAfter) return
        const remaining = Date.parse(state.deleteAfter) - Date.parse(state.now)
        const timeout = setTimeout(refresh, Math.max(1000, remaining + 100))
        return () => clearTimeout(timeout)
    }, [state, refresh])
    const check = useCallback((result: Result) => {
        if (['locked', 'expired', 'unauthorized', 'forbidden'].includes(result.error ?? '')) {
            if (result.error === 'locked' || result.error === 'unauthorized') setState(undefined)
            void refresh()
        }
        return result
    }, [refresh])
    const save: Session['save'] = async (action, input, file) => {
        if (saving.current) return { ok: false, error: 'busy' }
        saving.current = true
        setBusy(true)
        try {
            const key = JSON.stringify([action, input, file?.name, file?.size, file?.lastModified])
            const old = uncertain.current.get(key)
            const requestId = old ?? crypto.randomUUID()
            const response = await sendChange(api, action, input, requestId, file, !!old)
            if (response.error === 'unknown') uncertain.current.set(key, requestId)
            else uncertain.current.delete(key)
            if (response.ok || ['conflict', 'has_data', 'visited', 'photo_limit'].includes(response.error ?? '')) {
                if (['profile', 'disconnect', 'restore'].includes(action)) await refresh()
                else setRevision(count => count + 1)
            }
            return check(response)
        } finally {
            saving.current = false
            setBusy(false)
        }
    }
    return { state, refresh, busy, revision, api, save, check, restored, acknowledge: () => setRestored(false) }
}

export const useQuery = (session: Session, action: Action, input: Input) => {
    const { api, revision, check } = session
    const key = JSON.stringify(input)
    const [data, setData] = useState<{ key:string; result:Result; revision:number }>()
    useEffect(() => {
        let alive = true
        api.run(action, JSON.parse(key)).catch(unavailable).then(result => {
            if (alive) setData({key, result: check(result), revision})
        })
        return () => { alive = false }
    }, [api, action, check, key, revision])
    return {
        result: data?.key === key ? data.result : undefined,
        pending: data?.key !== key || data?.revision !== revision,
    }
}
