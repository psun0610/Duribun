import { useCallback, useEffect, useRef, useState } from 'react'

import type { Kind, Result } from '../../types'
import type { PlaceList, Session } from '../types/ui.types'
import { loadPlaces } from '../utils/places.utils'

export const usePlaces = ({api,revision,check,updates}:Session, kind:Kind, enabled = true):PlaceList => {
    const version = kind === 'legacy' ? updates?.all : updates?.[kind]
    const [data,setData] = useState<{revision:number;result:Result}>()
    const sequence = useRef(0)
    const reload = useCallback(async () => {
        const request = ++sequence.current
        const cancelled = () => request !== sequence.current
        const result = await loadPlaces(api,kind,cancelled)
        if (cancelled()) return
        setData({revision,result:check(result)})
        return result.ok ? result.items : undefined
    },[api,check,revision,kind])
    useEffect(() => {
        if (!enabled) return
        const counter = sequence
        void reload()
        return () => { counter.current++ }
    }, [reload,enabled,version])
    return {result:data?.result, places:data?.result.items ?? [], pending:data?.revision !== revision, reload}
}
