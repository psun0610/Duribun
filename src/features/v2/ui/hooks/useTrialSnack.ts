import { type RefObject, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'

import type { DailyCare, TrialSnackProps } from '../types/careRoom.types'
import { playSnackAd } from './useSnackBridge'

export const trialScope=(selfId:string,coupleId:string)=>'duribun.snack-trial.v1:'+selfId+':'+coupleId

// The value is the server's Korean day number. Keep only the latest day per profile.
const hasGiven=(key:string,date:number)=>{
    try {
        const saved=localStorage.getItem(key)
        return !!saved && Number(saved)>=date
    }
    catch { return false }
}

export const requestTrialSnack=async(key:string,date:number,deadline:number,signal:AbortSignal)=>{
    if (signal.aborted) return 'cancelled'
    if (Date.now()>=deadline) return 'expired'
    try {
        const previous=localStorage.getItem(key)
        if (previous!==null && Number(previous)>=date) return 'already'
        // Check write access before starting an ad without consuming today's turn.
        localStorage.setItem(key,previous ?? '')
    } catch { return 'storage' }
    try {
        const result=await playSnackAd(signal)
        if (signal.aborted) return 'cancelled'
        if (Date.now()>=deadline) return 'expired'
        if (result!=='earned') return result
    } catch { return 'error' }
    try {
        if (hasGiven(key,date)) return 'already'
        localStorage.setItem(key,String(date))
        return 'earned'
    } catch { return 'storage' }
}

const subscribe=(notify:()=>void)=>{
    window.addEventListener('storage',notify)
    window.addEventListener('pageshow',notify)
    return ()=>{
        window.removeEventListener('storage',notify)
        window.removeEventListener('pageshow',notify)
    }
}

export const useTrialSnack=(trial:TrialSnackProps|undefined,care:DailyCare,close:()=>void,source:RefObject<HTMLButtonElement|null>)=>{
    const {date,day,actor}=care
    const key=trial ? trialScope(trial.selfId,trial.coupleId) : ''
    const isEligible=!!trial && day.cookie!==null && !day.special[actor]
    const serverTime=trial?.serverTime
    const active=useRef<AbortController|null>(null)
    const deadline=useRef(0)
    const [stage,setStage]=useState<'idle'|'pending'|'error'|'cancelled'|'storage'|'unavailable'|'expired'>('idle')
    const [claimed,setClaimed]=useState(false)
    const persisted=useSyncExternalStore(subscribe,()=>isEligible && hasGiven(key,date),()=>false)
    const done=claimed || persisted

    useLayoutEffect(()=>{
        const now=Date.now()
        const server=serverTime ? Date.parse(serverTime) : now
        deadline.current=(date+1)*86_400_000-9*3_600_000 + (Number.isFinite(server) ? now-server : 0)
    },[date,serverTime])

    const cancel=()=>{
        active.current?.abort()
        active.current=null
    }
    useLayoutEffect(()=>{
        const leave=()=>{
            cancel()
            setStage('idle')
            if (trial?.isOpen) close()
        }
        window.addEventListener('pagehide',leave)
        return ()=>{
            window.removeEventListener('pagehide',leave)
        }
    })
    useLayoutEffect(()=>cancel,[key,date,isEligible,trial?.isOpen])

    const handleClose=()=>{
        cancel()
        setStage('idle')
        close()
    }
    const handlePlay=async()=>{
        if (!trial?.isOpen || !isEligible || active.current || done || !source.current) return
        const controller=new AbortController()
        active.current=controller
        setStage('pending')
        const result=await requestTrialSnack(key,date,deadline.current,controller.signal)
        if (controller.signal.aborted || active.current!==controller) return
        active.current=null
        if (result==='already') return handleClose()
        if (result!=='earned') return setStage(result)
        const rect=source.current.getBoundingClientRect()
        setClaimed(true)
        setStage('idle')
        trial.onEarned({x:rect.left+rect.width/2,y:rect.top+rect.height/2})
    }
    return {isEligible,done,stage,handlePlay,handleClose,cancel}
}
