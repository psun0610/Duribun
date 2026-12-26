import { useCallback, useEffect, useRef, useState } from 'react'

import type { Kind, Result } from '../../types'
import type { PlaceList, Session } from '../types/ui.types'
import { readSnapshot } from '../utils/snapshot'
import { loadPlaces } from '../utils/places.utils'

export const usePlaces = ({api,revision,check,updates,commits}:Session, kind:Kind, enabled = true):PlaceList => {
    const version = kind === 'legacy' ? updates?.all : updates?.[kind]
    const [data,setData] = useState<{revision:number;result:Result;epoch:number}>()
    useEffect(()=>enabled ? commits?.mount(kind) : undefined,[commits,kind,enabled])
    useEffect(()=>{
        if (enabled && data?.result.ok) commits?.rendered(kind,data.epoch)
    },[commits,kind,data,enabled])
    const sequence = useRef(0)
    const reload = useCallback(async () => {
        const request = ++sequence.current
        const cancelled = () => request !== sequence.current
        const epoch=commits?.version()??0
        const result = await readSnapshot(()=>loadPlaces(api,kind,cancelled),()=>!cancelled())
        if (cancelled() || !result) return
        setData({revision,result:check(result),epoch})
        return result.ok ? result.items : undefined
    },[api,check,revision,kind,commits])
    useEffect(() => {
        if (!enabled) return
        const counter = sequence
        void reload()
        return () => { counter.current++ }
    }, [reload,enabled,version])
    return {result:data?.result, places:data?.result.items ?? [], pending:data?.revision !== revision, reload}
}
