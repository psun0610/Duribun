import { useEffect, useState, type MouseEvent } from 'react'
import type { Session } from './types/ui.types'
import { Biscuit, type SnackOrigin } from './pet/Biscuit'
import s from './GrowthSnack.module.scss'

export function GrowthSnack({session,onFed}:{session:Session;onFed:(origin:SnackOrigin)=>void}) {
    const {state,busy,save} = session
    const [error,setError] = useState('')
    const {growth,coupleId} = state
    useEffect(() => {
        if (!error) return
        const timer = window.setTimeout(() => setError(''),4500)
        return () => window.clearTimeout(timer)
    },[error])
    const feed = async (event:MouseEvent<HTMLButtonElement>) => {
        if (busy || !growth?.snack) return
        const {left,top,width,height}=event.currentTarget.getBoundingClientRect()
        setError('')
        const result = await save('snack',{coupleId,revision:growth.revision})
        if (result.ok) onFed({x:left+width/2,y:top+height/2})
        else setError(result.error === 'conflict' ? '간식 상태가 바뀌었어요.' : '잠시 후 다시 시도해 주세요.')
    }
    return <>
        {growth?.snack && <button type="button" className={s.feed} aria-label="간식 주기" title="간식 주기" disabled={busy} onClick={feed}>
            <svg viewBox="-27 -27 54 54" width="23" height="23" aria-hidden><Biscuit/></svg>
        </button>}
        {error && <span role="status" className={s.feedback}>{error}</span>}
    </>
}
