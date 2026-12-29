import { useCallback, useEffect, useRef, useState } from 'react'

import { daysRequest } from '../../../days/client'
import type { DayInput, DayStatus, Notes } from '../../../days/days.types'
import type { Api, Session } from '../../types/ui.types'
import type { DayNotes } from '../types/day.types'

export type { DayNote } from '../../../days/days.types'

export function useDayNotes({state,revision,updates,api}: Session):DayNotes {
    const space = state.coupleId
    const account = state.self?.id
    const qa = process.env.NODE_ENV === 'development' && space==='qa' && account==='qa'
    const [notes,setNotes]=useState<Notes>({})
    const [failed,setFailed]=useState(false)
    const [loading,setLoading]=useState(!qa)
    const [retry,setRetry]=useState(0)
    const reload = useCallback(()=>setRetry(i=>i+1),[])
    const request = useRef(0)
    const saving = useRef(false)

    useEffect(()=>{
        if (!space || !account || qa) return
        const controller = new AbortController()
        const version = ++request.current
        const load = async () => {
            if (controller.signal.aborted) return
            try {
                const loaded = await daysRequest(space,account,undefined,controller.signal)
                if (controller.signal.aborted || version!==request.current || loaded==='stale') return
                setNotes(loaded)
                setFailed(false)
            } catch {
                if (!controller.signal.aborted && version===request.current) setFailed(true)
            } finally {
                if (!controller.signal.aborted && version===request.current) setLoading(false)
            }
        }
        queueMicrotask(load)
        return ()=>controller.abort()
    },[qa,space,account,revision,updates?.all,retry])

    const save = useCallback(async (data:DayInput):Promise<DayStatus>=>{
        if (saving.current || !space || !account) return 'error'
        saving.current=true
        try {
            if (qa) {
                const {date,title,line,order,cover}=data
                setNotes(previous=>({...previous,[date]:{date,title,line,order,cover:
                    cover===undefined ? previous[date]?.cover ?? null : cover,revision:data.revision+1}}))
                const fixture=api as Api & {qaDayTimes?:(visits:DayInput['visits'])=>void}
                fixture.qaDayTimes?.(data.visits)
                return 'saved'
            }
            const result=await daysRequest(space,account,data)
            if (result==='stale') {
                reload()
                return 'stale'
            }
            ++request.current
            setNotes(previous=>({...previous,...result}))
            return 'saved'
        } catch {
            return 'error'
        } finally {
            saving.current=false
        }
    },[account,space,qa,reload,api])
    return {notes,failed,loading,reload,save}
}
