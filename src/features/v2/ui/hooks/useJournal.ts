import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import { wardrobeDelivery } from '../utils/wardrobeDelivery'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { Api, Session } from '../types/ui.types'
import type { Action, Input, Result } from '../../types'
import { sendChange, unavailable } from '../utils/journal.utils'
import { watchJournal, invalidate } from '../utils/watchJournal'
import { readSnapshot } from '../utils/snapshot'
import { keepNewerGrowth, readWardrobe, reconcileGrowth } from '../utils/wardrobeSync'

export const useJournal = (api: Api) => {
    const [state, setState] = useState<Result>()
    const [revision, setRevision] = useState(0)
    const [updates, setUpdates] = useState({visited:0,candidate:0,all:0,details:new Map<string,number>()})
    const [busy, setBusy] = useState(false)
    const [restored, setRestored] = useState(false)
    const lockedCouple = useRef<string | undefined>(undefined)
    const saving = useRef(false)
    const sequence = useRef(0)
    const uncertain = useRef(new Map<string, string>())
    const readState = useCallback(async (background:boolean, growthOnly=false) => {
        const current = ++sequence.current
        const next = await readSnapshot(()=>api.run('state'),()=>current===sequence.current)
        if (!next || current !== sequence.current) return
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
        setState(previous=>keepNewerGrowth(previous,next))
        if (growthOnly && next.status === 'active') return
        setRevision(value => value + 1)
    }, [api])
    const refresh = useCallback(() => readState(false), [readState])
    const delivery=useRef<ReturnType<typeof wardrobeDelivery>|undefined>(undefined)
    const coupleId = state?.coupleId
    const userId = state?.self?.id
    const subscribed=!!coupleId && !!userId && !!api.subscribe
    const resumeVisible=useCallback(()=>{ if (!document.hidden && !subscribed) void refresh() },[subscribed,refresh])
    useEffect(()=>{
        document.addEventListener('visibilitychange',resumeVisible)
        return ()=>document.removeEventListener('visibilitychange',resumeVisible)
    },[resumeVisible])
    useEffect(() => {
        const counter = sequence
        const resume = () => { if (!document.hidden) void refresh() }
        const hide = () => {
            sequence.current++
            setState(undefined)
        }
        const restore = (event: PageTransitionEvent) => { if (event.persisted) resume() }
        const initial = window.setTimeout(refresh, 0)
        window.addEventListener('pagehide', hide)
        window.addEventListener('pageshow', restore)
        return () => {
            window.clearTimeout(initial)
            counter.current++
            window.removeEventListener('pagehide', hide)
            window.removeEventListener('pageshow', restore)
        }
    }, [refresh,readState])
    useEffect(() => {
        if (!coupleId || !userId || !api.subscribe) return
        const channel=wardrobeDelivery({
            async send(kind,revision) {
                await createBrowserSupabaseClient().rpc('wardrobe_signal',{
                    p_couple:coupleId,p_revision:revision,p_signal:kind,
                })
            },
            async load() {
                if (document.hidden) return
                const next=await readWardrobe()
                if (delivery.current!==channel || document.hidden || !next) return
                if (next==='expired' || next.coupleId!==coupleId || next.userId!==userId) {
                    await readState(true)
                    return
                }
                setState(previous=>reconcileGrowth(previous,next))
            },
        })
        delivery.current=channel
        const stop=watchJournal(api.subscribe, coupleId, () => readState(true),
            events => {
                setUpdates(current => invalidate(current,events))
                void readState(true,true)
            },channel.signal)
        return ()=>{
            stop()
            channel.stop()
            delivery.current=undefined
        }
    }, [api, coupleId, userId, readState])
    useEffect(()=>{
        if (state?.status==='active' && state.growth) delivery.current?.rendered(state.growth.revision)
    },[state,api])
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
            const pending=(action==='equip' || action==='snack') && typeof input.revision==='number'
                ? {channel:delivery.current,revision:input.revision+1} : undefined
            pending?.channel?.begin(pending.revision)
            const response = await sendChange(api, action, input, requestId, file, !!old)
            pending?.channel?.finish(pending.revision,response.ok)
            if (response.error === 'unknown') uncertain.current.set(key, requestId)
            else uncertain.current.delete(key)
            if (response.ok || ['conflict', 'has_data', 'visited', 'photo_limit'].includes(response.error ?? '')) {
                if (['profile', 'disconnect', 'restore', 'pairSettings', 'proposePet', 'acceptPet', 'guide', 'equip', 'snack', 'visit', 'register', 'review', 'updatePlace'].includes(action)) await refresh()
                else setRevision(count => count + 1)
            }
            return check(response)
        } finally {
            saving.current = false
            setBusy(false)
        }
    }
    return { state, refresh, busy, revision, updates, api, save, check, restored, acknowledge: () => setRestored(false) }
}

export const useQuery = (session: Session, action: Action, input: Input) => {
    const { api, revision, check } = session
    const version = session.updates?.details.get(String(input.id)) ?? session.updates?.all
    const key = JSON.stringify(input)
    const [data, setData] = useState<{ key:string; result:Result; revision:number }>()
    useEffect(() => {
        let alive = true
        api.run(action, JSON.parse(key)).catch(unavailable).then(result => {
            if (alive) setData({key, result: check(result), revision})
        })
        return () => { alive = false }
    }, [api, action, check, key, revision, version])
    return {
        result: data?.key === key ? data.result : undefined,
        pending: data?.key !== key || data?.revision !== revision,
    }
}
