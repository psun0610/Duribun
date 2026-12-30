import { useState } from 'react'
import type { Session } from '../types/ui.types'

export function useJournalChoice<T extends string>(session: Session, field: string, choices:readonly T[]) {
    const {coupleId,self}=session.state
    const key=self?.id && coupleId ? JSON.stringify(['journal','user',coupleId,self.id,field]) : null
    const [value,setValue]=useState<T>(()=>{
        try {return choices.find(v=>key && localStorage.getItem(key)===v) ?? choices[0]}
        catch {return choices[0]}
    })
    return [value,(next:T)=>{
        setValue(next)
        try {if(key) localStorage.setItem(key,next)} catch { /* Private browsing can disable storage. */ }
    }] as const
}
