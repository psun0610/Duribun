import { useCallback, useEffect, useRef, useState } from 'react'

import type { Kind, Result } from '../../types'
import type { PlaceList, Session } from '../types/ui.types'
import { readSnapshot } from '../utils/snapshot'
import { loadPlaces } from '../utils/places.utils'
import { mergeLocations } from '../utils/placeFeed'
import { unavailable } from '../utils/journal.utils'

export const usePlaces = ({api,revision,check,updates,commits}:Session, kind:Kind, enabled = true):PlaceList => {
    const version = kind === 'legacy' ? updates?.all : updates?.[kind]
    const [data,setData] = useState<{revision:number;result:Result;epoch:number;interrupted?:boolean}>()
    useEffect(()=>enabled ? commits?.mount(kind) : undefined,[commits,kind,enabled])
    useEffect(()=>{
        if (enabled && data?.result.ok) commits?.rendered(kind,data.epoch)
    },[commits,kind,data,enabled])
    const active = useRef<AbortController | undefined>(undefined)
    const reload = useCallback(async () => {
        active.current?.abort()
        const controller = new AbortController()
        active.current = controller
        const cancelled = () => controller.signal.aborted
        const epoch=commits?.version()??0
        let stream:AsyncGenerator<Result> | undefined
        const result = await readSnapshot(async ()=>{
            if (!api.list) return loadPlaces(api,kind,cancelled)
            stream = api.list(kind, controller.signal)
            const first = await stream.next()
            if (first.done) return unavailable()
            if (!first.value.ok) await stream.return(undefined)
            return first.value
        },()=>!cancelled())
        if (cancelled() || !result) return
        setData({revision,result:check(result),epoch})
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
                        setData({revision,result:check(patch),epoch})
                        return
                    }
                    snapshot = mergeLocations(snapshot,patch.items ?? [])
                    setData({revision,result:snapshot,epoch})
                }
            } catch {
                // The complete snapshot remains usable after a transport failure.
            }
            if (cancelled() || document.hidden || !snapshot.items?.some(p=>p.live==='loading')) return
            const items = snapshot.items.map(p=>p.live==='loading' ? {...p,live:'missing' as const} : p)
            setData({revision,result:{...snapshot,items},epoch,interrupted:true})
        }
        if (stream) void enrich(stream)
        return result.items
    },[api,check,revision,kind,commits])
    useEffect(() => {
        if (!enabled) return
        const request = active
        let disposed = false
        // Skip the discarded mount when React replays effects.
        queueMicrotask(() => { if (!disposed) void reload() })
        return () => {
            disposed = true
            request.current?.abort()
        }
    }, [reload,enabled,version])
    return {result:data?.result, places:data?.result.items ?? [], pending:data?.revision !== revision,
        interrupted:data?.interrupted, reload}
}
