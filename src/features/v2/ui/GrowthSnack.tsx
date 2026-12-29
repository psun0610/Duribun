import { Button } from '@/components/ui/Button'
import { useEffect, useState, type MouseEvent } from 'react'
import type { Session } from './types/ui.types'
import { Biscuit, type SnackOrigin } from './pet/Biscuit'
import { FoodIcon } from './pet/FoodIcon'
import s from './GrowthSnack.module.scss'

export function GrowthSnack({session,onFed}:{session:Session;onFed:(origin:SnackOrigin)=>void}) {
    const {state,busy,save} = session
    const [error,setError] = useState('')
    const {growth,coupleId} = state
    const food = growth?.care?.kind
    const label = !growth?.care ? '간식 주기' : food==='milk'?'우유 주기':'쿠키 주기'
    useEffect(() => {
        if (!error) return
        const timer = window.setTimeout(() => setError(''),4500)
        return () => window.clearTimeout(timer)
    },[error])
    const feed = async (event:MouseEvent<HTMLButtonElement>) => {
        if (busy || !growth?.snack) return
        const {left,top,width,height}=event.currentTarget.getBoundingClientRect()
        setError('')
        const result = await save('snack',{coupleId,revision:growth.revision,
            ...(food ? {kind:food,date:growth.care?.date} : {})})
        if (result.ok) onFed({x:left+width/2,y:top+height/2,food:food??'cookie'})
        else setError(result.error === 'conflict' ? '간식 상태가 바뀌었어요.' : '잠시 후 다시 시도해 주세요.')
    }
    return <>
        {growth?.snack && (!growth.care || food) && <Button variant="neutral" type="button" className={s.feed} aria-label={label} title={label} disabled={busy} onClick={feed}>
            {food==='milk' ? <span className={s.milk}><FoodIcon food="milk"/></span> :
                <svg viewBox="-27 -27 54 54" width="23" height="23" aria-hidden><Biscuit/></svg>}
        </Button>}
        {error && <span role="status" className={s.feedback}>{error}</span>}
    </>
}
