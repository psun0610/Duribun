import { useEffect, useState } from 'react'
import type { Api, Entry } from '../types/ui.types'
import { pushEntry } from '../utils/push.utils'

// Only the authenticated server can resolve an opaque delivery ID. Never
// construct a route directly from a user-supplied place ID in the URL.
export const usePushEntry = (client: Api['push'], scope?: string) => {
    const [request, setRequest] = useState(() =>
        client && typeof window !== 'undefined' ? new URL(location.href).searchParams.get('push') : null)
    const [result, setResult] = useState<{scope:string; route:Entry|null; failed?:boolean}>()
    const [attempt, setAttempt] = useState(0)
    const retry = () => { setResult(undefined); setAttempt(n => n + 1) }
    const clear = () => {
        const url = new URL(location.href)
        url.searchParams.delete('push')
        history.replaceState(history.state, '', url)
    }
    useEffect(() => {
        if (!request || !scope || !client) return
        let active = true
        client.openPush(request).then(data => {
            if (!active) return
            clear()
            setResult({scope, route: pushEntry(data)})
        }).catch(() => {
            if (active) setResult({scope, route:null, failed:true})
        })
        return () => { active = false }
    }, [request, scope, client, attempt])
    return {
        loading: !!request && scope !== result?.scope,
        route: request && result?.scope === scope ? result?.route : undefined,
        failed: !!request && result?.scope === scope && result?.failed,
        retry,
        dismiss: () => { clear(); setRequest(null) },
    }
}
