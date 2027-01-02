import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import { photoRequestId } from '../../photoRequest'
import { journalCommit } from '../utils/journalCommit'
import { deliveryKey, journalDelivery, type Change } from '../utils/journalDelivery'
import { wardrobeDelivery } from '../utils/wardrobeDelivery'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { Api, Session } from '../types/ui.types'
import type { Action, Input, Result } from '../../types'
import { sendChange, unavailable } from '../utils/journal.utils'
import { watchJournal, invalidate, invalidateLocal, awaitingLocal } from '../utils/watchJournal'
import { readSnapshot } from '../utils/snapshot'
import { keepNewerGrowth, readWardrobe, reconcileGrowth } from '../utils/wardrobeSync'
import { useJournalPush } from './useJournalPush'
import { localChange } from '../utils/placeDelta'

// Register spans the duplicate check. CoverAction excludes automatic upload covers.
const FORM_ACTIONS = new Set<Action | 'upload'>([
    'review', 'visit', 'updatePlace', 'profile', 'pairSettings', 'equip', 'proposePet', 'acceptPet',
])

export const useJournal = (api: Api) => {
    const [commits]=useState(journalCommit)
    const batching = useRef(false)
    const [applied,setApplied]=useState(0)
    const deliveries=useRef<ReturnType<typeof journalDelivery>|undefined>(undefined)
    const [state, setState] = useState<Result>()
    const [{revision,blockingRevision}, setRevision] = useState({revision:0,blockingRevision:0})
    const advance = useCallback((quiet=false) => {
        // A reconnect must not unlock an earlier local write still awaiting its snapshot.
        setRevision(prev=>({revision:prev.revision+1,
            blockingRevision:quiet ? prev.blockingRevision : prev.revision+1}))
    },[])
    const activePair = useRef<string | undefined>(undefined)
    // Recovery of a missed event refreshes the open detail only. It must
    // never invalidate the full list request already repairing that gap.
    const [detailRecovery,setDetailRecovery] = useState(0)
    const recoverDetail = useCallback(()=>setDetailRecovery(value=>value+1),[])
    const [updates, setUpdates] = useState({visited:0,candidate:0,all:0,details:new Map<string,number>()})
    const [operation, setOperation] = useState<Action | 'upload'>()
    const busy = operation !== undefined
    const [backgroundSave,setBackgroundSave] = useState(false)
    const savingForm = busy && !backgroundSave && FORM_ACTIONS.has(operation)
    const [restored, setRestored] = useState(false)
    const lockedCouple = useRef<string | undefined>(undefined)
    const saving = useRef(false)
    const sequence = useRef(0)
    // A targeted update can supersede an in-flight reconnect read.
    const needsFullRefresh = useRef<false | 'quiet' | 'blocking'>(false)
    const uncertain = useRef(new Map<string, string>())
    const readState = useCallback(async (background:boolean, growthOnly=false, recovery=false) => {
        if (!growthOnly && needsFullRefresh.current !== 'blocking') {
            needsFullRefresh.current = recovery ? 'quiet' : 'blocking'
        }
        const version=commits.version()
        const current = ++sequence.current
        const valid=()=>current===sequence.current
        const read=()=>api.run('state')
        let next = await readSnapshot(read,valid)
        if (background && activePair.current && (next?.error==='unauthorized'||next?.error==='forbidden')) {
            await new Promise(resolve=>setTimeout(resolve,350))
            if (!valid() || document.hidden) return
            next=await readSnapshot(read,valid)
        }
        if (!next || current !== sequence.current) return
        if (background && (next.error === 'unavailable' || next.error === 'rate_limit')) return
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
        if (next.ok) setApplied(version)
        const snapshot=next
        setState(previous=>keepNewerGrowth(previous,snapshot))
        const pair = next.status === 'active' && next.coupleId && next.self?.id
            ? JSON.stringify([next.coupleId,next.self.id]) : undefined
        const samePair = !!pair && pair === activePair.current
        activePair.current = pair
        if (!needsFullRefresh.current && samePair) return
        advance(samePair && needsFullRefresh.current === 'quiet')
        needsFullRefresh.current = false
    }, [api,commits,advance])
    const refresh = useCallback(() => readState(false), [readState])
    const delivery=useRef<ReturnType<typeof wardrobeDelivery>|undefined>(undefined)
    const coupleId = state?.coupleId
    useEffect(()=>{commits.rendered('state',applied)},[commits,applied])
    const day=state?.growth?.care?.date
    const serverTime=state?.now
    useEffect(()=>{
        if (day===undefined || !serverTime) return
        const midnight=(day+1)*86400000-9*3600000
        const remaining=midnight-Date.parse(serverTime)
        if (!Number.isFinite(remaining)) return
        const timer=setTimeout(()=>void readState(true,true),Math.max(1000,remaining+150))
        return ()=>clearTimeout(timer)
    },[day,serverTime,readState])
    const subscribed=!!coupleId && !!api.subscribe
    const resumeVisible=useCallback(()=>{ if (!document.hidden && !subscribed) void readState(true,false,true) },[subscribed,readState])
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
        if (!coupleId || !api.subscribe) return
        let flush: ReturnType<typeof setTimeout>|undefined
        const queue: Change[]=[]
        const shared=journalDelivery(coupleId,(event,done)=>{
            commits.expect(event,done)
            batching.current = true
            queue.push(event)
            if (flush!==undefined) return
            flush=setTimeout(()=>{
                flush=undefined
                batching.current = false
                const changes=queue.splice(0).filter(change=>change.kind!=='state')
                const epoch = commits.version()
                if (changes.length) setUpdates(current=>invalidate(current,changes,epoch))
                void readState(true,true)
            },100)
        })
        deliveries.current=shared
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
                if (next==='expired' || next.coupleId!==coupleId) {
                    await readState(true)
                    return
                }
                setState(previous=>reconcileGrowth(previous,next))
            },
        })
        delivery.current=channel
        const stop=watchJournal(api.subscribe, coupleId, () => readState(true,false,true),
            events => {
                const epoch = batching.current ? -1 : commits.version()
                setUpdates(current => invalidate(current,events,epoch))
                void readState(true,true)
            },channel.signal,shared.signal)
        return ()=>{
            stop()
            clearTimeout(flush)
            batching.current = false
            shared.stop()
            commits.clear()
            deliveries.current=undefined
            channel.stop()
            delivery.current=undefined
        }
    }, [api, coupleId, commits, readState])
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
    const save: Session['save'] = async (action, input, file, background = false) => {
        if (saving.current) return { ok: false, error: 'busy' }
        saving.current = true
        setBackgroundSave(background)
        setOperation(action)
        try {
            const key = JSON.stringify([action, input, file?.name, file?.size, file?.lastModified])
            const old = uncertain.current.get(key)
            const requestId = old ?? (file ? photoRequestId() : crypto.randomUUID())
            const pending=(action==='equip' || action==='snack') && typeof input.revision==='number'
                ? {channel:delivery.current,revision:input.revision+1} : undefined
            const shared=!pending && action!=='guide' ? deliveries.current : undefined
            const keyForPeer=shared ? await deliveryKey(requestId).catch(()=>undefined) : undefined
            if (keyForPeer) shared?.begin(keyForPeer)
            pending?.channel?.begin(pending.revision)
            const response = await sendChange(api, action, input, requestId, file, !!old)
            pending?.channel?.finish(pending.revision,response.ok,response.revision)
            if (keyForPeer) shared?.finish(keyForPeer,response.ok)
            if (response.error === 'unknown') uncertain.current.set(key, requestId)
            else uncertain.current.delete(key)
            // A photo can disappear while the picker is open on the other device.
            const missingCover = action === 'setCover' && response.error === 'not_found'
            const change = response.ok && api.list && localChange(action, response, input)
            if (change) {
                const epoch = batching.current ? -1 : commits.version()
                setUpdates(current => invalidateLocal(current, change, epoch))
                if (['visit','register','review','updatePlace'].includes(action)) await readState(background,true)
                return response
            }
            if (response.ok || missingCover || ['conflict', 'has_data', 'visited', 'photo_limit'].includes(response.error ?? '')) {
                if (pending) await readState(false,true)
                else if (['profile', 'disconnect', 'restore', 'pairSettings', 'proposePet', 'acceptPet', 'guide', 'visit', 'register', 'review', 'updatePlace'].includes(action)) await readState(background)
                else advance()
            }
            return check(response)
        } catch (error) {
            if (FORM_ACTIONS.has(action)) return unavailable()
            throw error
        } finally {
            saving.current = false
            setOperation(undefined)
        }
    }
    const push = useJournalPush(api.push, state, revision, updates)
    return { state, push, commits, refresh, busy, savingForm, revision, blockingRevision, updates, api, save, check, restored,
        detailRecovery, recoverDetail, acknowledge: () => setRestored(false) }
}

export const useQuery = (session: Session, action: Action, input: Input, watchVisits=false) => {
    const { api, revision, check, commits } = session
    const version = watchVisits ? session.updates?.visited : session.updates?.details.get(String(input.id)) ?? session.updates?.all
    const local = session.updates?.local
    const key = JSON.stringify(input)
    const view='detail:'+String(input.id)
    const [data, setData] = useState<{ key:string; result:Result; revision:number;epoch:number;version?:number }>()
    useEffect(()=>commits?.mount(view),[commits,view])
    useEffect(()=>{
        if (data?.key===key && (data.result.ok || data.result.error==='not_found')) commits?.rendered(view,data.epoch)
    },[commits,view,data,key])
    useEffect(() => {
        let alive = true
        const epoch=commits?.version()??0
        readSnapshot(()=>api.run(action, JSON.parse(key)),()=>alive).then(result => {
            if (alive && result) setData({key, result: check(result), revision,epoch,version})
        })
        return () => { alive = false }
    }, [api, action, check, key, revision, version,commits,session.detailRecovery])
    return {
        result: data?.key === key ? data.result : undefined,
        pending: data?.key !== key || awaitingLocal(data?.revision,session.blockingRevision ?? revision) ||
            (!!local && local.id === input.id && awaitingLocal(data?.version,local.stamp)),
    }
}
