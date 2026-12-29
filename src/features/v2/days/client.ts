import type { DayInput, Notes } from './days.types'

export async function daysRequest(space:string, account:string, input?:DayInput, signal?:AbortSignal) {
    const query = new URLSearchParams({space,account})
    const response = await fetch('/api/journal/days?'+query,{
        method:input ? 'POST' : 'GET', cache:'no-store', signal,
        headers:input ? {'Content-Type':'application/json'} : undefined,
        body:input ? JSON.stringify({...input,op:'save'}) : undefined,
    })
    if (response.status===409) return 'stale' as const
    if (!response.ok) throw new Error('days')
    const data:{ok:boolean;notes:Notes}=await response.json()
    if (!data.ok || !data.notes) throw new Error('days')
    return data.notes
}
