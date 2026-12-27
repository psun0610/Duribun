'use client'

import { useReportWebVitals } from 'next/web-vitals'
import { useEffect } from 'react'
import { names, parseVitals, type Vitals } from '@/lib/vitals'

let pending: Vitals = {}
let timer: number | undefined
const enabled = () => navigator.doNotTrack !== '1' && !Reflect.get(navigator,'globalPrivacyControl')
function flush() {
    window.clearTimeout(timer)
    timer = undefined
    const values = parseVitals(pending)
    pending = {}
    if (!values || !enabled()) return
    void fetch('/api/vitals', {
        method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(values),
        credentials:'omit', referrerPolicy:'origin', keepalive:true, mode:'same-origin',
    }).catch(()=>undefined)
}

// Stable handler. Web Vitals are document metrics, not client-side tab timings.
function record({name,value}:{name:string;value:number}) {
    if (process.env.NODE_ENV!=='production' || !enabled()) return
    const navigation = performance.getEntriesByType('navigation')[0]
    if (!navigation || new URL(navigation.name).pathname!=='/app/places') return
    const key = names.find(n=>n===name)
    if (!key) return
    pending[key] = value
    if (document.hidden) queueMicrotask(flush)
    else timer ??= window.setTimeout(flush, 8000)
}

export const JournalVitals = () => {
    useReportWebVitals(record)
    useEffect(()=>{
        const hide = () => { if (document.hidden) queueMicrotask(flush) }
        document.addEventListener('visibilitychange',hide)
        window.addEventListener('pagehide',flush)
        return ()=>{
            document.removeEventListener('visibilitychange',hide)
            window.removeEventListener('pagehide',flush)
        }
    },[])
    return null
}
