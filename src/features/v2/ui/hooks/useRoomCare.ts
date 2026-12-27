import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

import type { SnackOrigin } from '../pet/Biscuit'
import type { CareStageProps, Meal, Point, RecordCare } from '../types/careRoom.types'
import { careDate } from '../utils/careRoom.utils'
import { TRIAL_SNACK_COPY } from '../const/careRoom.const'

export const useRoomCare = (props:CareStageProps) => {
    const [meal,setMeal]=useState<SnackOrigin>()
    const [notice,setNotice]=useState('')
    const latest=useRef<CareStageProps|null>(null)
    const pending=useRef(false)
    const date=props.care.date

    useLayoutEffect(()=>{
        latest.current=props
        return ()=>{ latest.current=null }
    })
    useEffect(()=>{
        if (!notice) return
        const id=window.setTimeout(()=>setNotice(''),4000)
        return ()=>clearTimeout(id)
    },[notice])
    useEffect(()=>{
        if (!meal) return
        const id=window.setTimeout(()=>setMeal(undefined),2350)
        return ()=>clearTimeout(id)
    },[meal])

    // Keep the rally's animation clock independent of a refreshed session.
    const record=useCallback<RecordCare>(async(kind,round)=>{
        const current=latest.current
        if (!current || current.care.date!==date || pending.current) return false
        const {session,growth}=current
        const {coupleId}=session.state
        // A slow play acknowledgement may unblock the queued fifth hit before React
        // has painted busy=false. The save lock is released before its promise resolves.
        if (!coupleId || (session.busy && kind!=='catch')) return false
        pending.current=true
        setNotice('')
        try {
            const result=await session.save('snack',{coupleId,revision:growth.revision,date,kind,...round})
            if (!result.ok) {
                if (result.error==='conflict') setNotice('돌봄 기록이 바뀌었어요. 다시 확인해 주세요.')
                else if (result.error==='unknown') setNotice('돌봄 기록에서 반영 여부를 확인해 주세요.')
                else setNotice('돌봄을 기록하지 못했어요. 다시 시도해 주세요.')
            }
            return result.ok
        } catch {
            setNotice('돌봄 기록을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.')
            return false
        } finally {
            pending.current=false
        }
    },[date])

    const feed=async(kind:Meal,origin:SnackOrigin)=>{
        if (meal || props.care.kind!==kind) return
        if (await record(kind)) setMeal({...origin,food:kind})
    }
    // Test treats are a visual effect only. Never route an ad callback to record().
    const showTrialSnack=(origin:Point)=>{
        setMeal({...origin,food:careDate(date).food})
        setNotice(TRIAL_SNACK_COPY.earned)
    }
    return {meal,notice,record,feed,showTrialSnack}
}
