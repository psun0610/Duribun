import { useCallback, useEffect, useRef, useState } from 'react'

import type { Kind, Result } from '../../types'
import type { PlaceList, Session } from '../types/ui.types'
import { readSnapshot } from '../utils/snapshot'
import { loadPlaces } from '../utils/places.utils'
import { mergeLocations } from '../utils/placeFeed'
import { nextDelta } from '../utils/placeDelta'
import { awaitingLocal } from '../utils/watchJournal'
import { unavailable } from '../utils/journal.utils'

export const usePlaces = ({api,revision,blockingRevision,check,updates,commits,recoverDetail}:Session, kind:Kind, enabled = true):PlaceList => {
    const version = kind === 'legacy' ? updates?.all : updates?.[kind]
    const patch = kind === 'legacy' ? undefined : updates?.patches?.[kind]
    const [data,setData] = useState<{revision:number;version?:number;result:Result;epoch:number;interrupted?:boolean}>()
    const previous = useRef<typeof data>(undefined)
    useEffect(()=>enabled ? commits?.mount(kind) : undefined,[commits,kind,enabled])
    useEffect(()=>{
        previous.current = enabled ? data : undefined
        if (enabled && data?.result.ok) commits?.rendered(kind,data.epoch)
    },[commits,kind,data,enabled])
    const active = useRef<AbortController | undefined>(undefined)
    const load = useCallback(async (automatic:boolean) => {
        active.current?.abort()
        const controller = new AbortController()
        active.current = controller
        const cancelled = () => controller.signal.aborted
        const epoch=commits?.version()??0
        const delta = automatic ? nextDelta(previous.current,patch,revision,epoch) : undefined
        if (delta) delta.onGap = recoverDetail
        let stream:AsyncGenerator<Result> | undefined
        const result = await readSnapshot(async ()=>{
            if (!api.list) return loadPlaces(api,kind,cancelled)
            stream = api.list(kind, controller.signal, delta)
            const first = await stream.next()
            if (first.done) return unavailable()
            if (!first.value.ok) await stream.return(undefined)
            return first.value
        },()=>!cancelled())
        if (cancelled() || !result) return
        const checked=check(result)
        setData(prior=>{
            // Only keep the last authorized rows for transient transport failures.
            if (prior?.result.ok && prior.epoch===epoch && prior.version===version && !checked.ok &&
                (checked.error==='unavailable'||checked.error==='rate_limit')) {
                return {revision,version,result:prior.result,epoch,interrupted:true}
            }
            return {revision,version,result:checked,epoch}
        })
        if (!result.ok) return
        // Commit a complete authorized list immediately. Coordinates are optional
        // and must not delay draw eligibility, counts, or the realtime receipt.
        const enrich = async (feed:AsyncGenerator<Result>) => {
            let snapshot = result
            try {
                for await (const patch of feed) {
                    if (cancelled()) return
                    if (!patch.ok) {
                        if (patch.error === 'unavailable' || patch.error === 'rate_limit') break
                        setData({revision,version,result:check(patch),epoch})
                        return
                    }
                    snapshot = mergeLocations(snapshot,patch.items ?? [])
                    setData({revision,version,result:snapshot,epoch})
                }
            } catch {
                // The complete snapshot remains usable after a transport failure.
            }
            if (cancelled() || document.hidden || !snapshot.items?.some(p=>p.live==='loading')) return
            const items = snapshot.items.map(p=>p.live==='loading' ? {...p,live:'missing' as const} : p)
            setData({revision,version,result:{...snapshot,items},epoch,interrupted:true})
        }
        if (stream) void enrich(stream)
        return result.items
    },[api,check,revision,kind,commits,patch,version,recoverDetail])
    const reload = useCallback(()=>load(false),[load])
    useEffect(() => {
        if (!enabled) return
        const request = active
        let disposed = false
        // Skip the discarded mount when React replays effects.
        queueMicrotask(() => { if (!disposed) void load(true) })
        return () => {
            disposed = true
            request.current?.abort()
        }
    }, [load,enabled])
    // A loading row can be waiting for a map that has never been opened.
    // After visibility clears the stream, restart it only for requested pins.
    useEffect(()=>{
        const demand=api.demand
        if (!enabled || !api.list || !demand) return
        const unresolved=new Map(data?.result.items?.filter(p=>p.live==='loading').map(p=>[p.id,p]))
        if (!unresolved.size) return
        let hidden=document.hidden
        let waiter:AbortController | undefined
        const resume=()=>{
            if (document.hidden) waiter?.abort()
            else if (hidden) {
                const controller=new AbortController()
                waiter=controller
                void demand.next(unresolved,controller.signal).then(({ids})=>{
                    if (ids.length && !controller.signal.aborted) void reload()
                })
            }
            hidden=document.hidden
        }
        document.addEventListener('visibilitychange',resume)
        return ()=>{
            waiter?.abort()
            document.removeEventListener('visibilitychange',resume)
        }
    },[enabled,api.list,api.demand,data,reload])
    const pending = !data || awaitingLocal(data.revision,blockingRevision ?? revision) ||
        (kind !== 'legacy' && awaitingLocal(data?.version,updates?.local?.[kind]))
    return {result:data?.result, places:data?.result.items ?? [], pending,
        interrupted:data?.interrupted, reload}
}
