import { useEffect, useState } from 'react'
import type { Pin, Result } from '../../types'
import type { Session } from '../types/ui.types'

const caches=new WeakMap<object,Map<string,Promise<Result>>>()

export function pinKey(pin?:Pin|null){
    return pin ? pin.latitude.toFixed(6)+','+pin.longitude.toFixed(6) : ''
}

// Keep only successful, short-lived session results. Never persist a reverse lookup.
export function usePinAddress(session:Session,pin?:Pin|null){
    const scope=session.commits ?? session.api
    const reverse=session.api.reverse
    const key=pinKey(pin)
    const [answer,setAnswer]=useState<{key:string;scope:object;address:string}>()
    const [attempt,retry]=useState(0)
    useEffect(()=>{
        if(!key || !reverse)return
        let active=true
        const timer=setTimeout(()=>{
            const [latitude,longitude]=key.split(',').map(Number)
            let cache=caches.get(scope)
            if(!cache){cache=new Map();caches.set(scope,cache)}
            let request=cache.get(key)
            if(!request){
                request=reverse({latitude,longitude}).catch(()=>({ok:false,error:'unavailable'}))
                if(cache.size>=32)cache.delete(cache.keys().next().value!)
                cache.set(key,request)
            }
            void request.then(result=>{
                const address=result.ok ? result.location?.address : ''
                if(!address && cache.get(key)===request)cache.delete(key)
                if(active)setAnswer({key,scope,address:address || ''})
            })
        },380)
        return ()=>{active=false;clearTimeout(timer)}
    },[key,scope,reverse,attempt])
    const current=answer?.scope===scope && answer.key===key ? answer : undefined
    return {address:current?.address || '',pending:!!key && !!reverse && !current,
        retry:()=>{setAnswer(undefined);retry(n=>n+1)}}
}
