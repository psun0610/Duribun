import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { ChangeKind } from './journalBroadcast'

export type Change = {kind:ChangeKind;id?:string}
type Apply=(event:Change,done:()=>void)=>void
type Signal=(kind:'retry'|'ack',key:string)=>Promise<void>

// Match the receipt without exposing the original write or storage key.
export async function deliveryKey(requestId:string) {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(requestId))
    return Array.from(new Uint8Array(bytes),value=>value.toString(16).padStart(2,'0')).join('')
}

export function journalDelivery(coupleId:string,apply:Apply,send:Signal=async(kind,key)=>{
    await createBrowserSupabaseClient().rpc('journal_signal',{
        p_couple:coupleId,p_delivery:key,p_signal:kind,
    })
}) {
    let stopped=false
    const pending=new Map<string,ReturnType<typeof setTimeout>>()
    const own=new Set<string>()
    const confirmed=new Set<string>()
    const displayed=new Set<string>()
    const applying=new Map<string,number>()
    function remember(set:Set<string>,key:string) {
        if (set.size>=512) set.delete(set.values().next().value!)
        set.add(key)
    }
    function notify(kind:'retry'|'ack',key:string) {
        if (!stopped) void send(kind,key).catch(()=>{/* bounded resend or reconnect */})
    }
    const cancel=(key:string)=>{
        clearTimeout(pending.get(key))
        pending.delete(key)
    }
    function schedule(key:string,attempt=0) {
        cancel(key)
        const delay=[3000,5000,9000][attempt]
        if (!delay || stopped || confirmed.has(key)) return
        pending.set(key,setTimeout(()=>{
            notify('retry',key)
            schedule(key,attempt+1)
        },delay))
    }
    return {
        begin(key:string) { remember(own,key) },
        finish(key:string,ok:boolean) {
            if (ok) schedule(key)
            else own.delete(key)
        },
        signal(kind:ChangeKind|'applied',key:string,id?:string) {
            if (stopped) return
            if (kind==='applied') {
                remember(confirmed,key)
                cancel(key)
                return
            }
            if (own.has(key)) return
            if (displayed.has(key)) return notify('ack',key)
            const now=Date.now()
            for (const [token,time] of applying) if (now-time>120000) applying.delete(token)
            if (now-(applying.get(key)??-Infinity)<2500) return
            applying.set(key,now)
            apply({kind,id},()=>{
                if (stopped || !applying.delete(key)) return
                remember(displayed,key)
                notify('ack',key)
            })
        },
        stop() {
            stopped=true
            for (const timer of pending.values()) clearTimeout(timer)
            pending.clear()
            applying.clear()
        },
    }
}
