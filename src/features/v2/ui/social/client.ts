import { useCallback, useEffect, useRef, useState } from 'react'
import { socialAction } from '../../social/actions'
import { errors, type Command, type Params, type Reply } from '../../social/model'
import type { Session } from '../types/ui.types'

export function localPreview() {
    return process.env.NODE_ENV==='development' && typeof window!=='undefined' && location.pathname==='/dev/v2-qa'
}

export function useSocial(session:Session) {
    const space=session.state.coupleId || ''
    const owner=session.api
    const [busy,setBusy]=useState(false)
    const [error,setError]=useState('')
    const lock=useRef(false)
    const generation=useRef(0)
    useEffect(()=>()=>{generation.current++},[space,owner])
    const request=useCallback(async(action:Command,input:Params={}):Promise<Reply>=>{
        try {
            if (localPreview()) return (await import('./preview')).preview(owner,action,input)
            return await socialAction(space,action,input)
        } catch {return {ok:false,error:'unavailable'}}
    },[space,owner])
    const run=useCallback(async(action:Command,input:Params={},done?:(r:Reply)=>void)=>{
        if (lock.current) return
        const stamp=generation.current
        lock.current=true
        setBusy(true)
        setError('')
        const result=await request(action,input)
        lock.current=false
        if (generation.current!==stamp) return
        setBusy(false)
        if (result.ok) done?.(result)
        else setError(errors[result.error || '']||errors.unavailable)
    },[request])
    return {request,run,busy,error,setError}
}

export function imageUrl(space:string,post:string,photo:string,full=false) {
    if (localPreview()) return photo
    return '/api/social/photo?space='+encodeURIComponent(space)+'&post='+encodeURIComponent(post)+'&photo='+encodeURIComponent(photo)+(full?'&full=1':'')
}
