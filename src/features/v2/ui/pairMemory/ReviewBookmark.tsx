import { Button } from '@/components/ui/Button'
import { Bookmark } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { lookup } from './lookup'

export function ReviewBookmark({session,place}:{session:Session;place:Place}) {
    const [mark,setMark]=useState<boolean>()
    const [error,setError]=useState(false)
    const [busy,setBusy]=useState(false)
    const {coupleId:space,growth}=session.state
    const {myReview:a,partnerReview:b}=place
    const ready=!!(a && b && !a.incomplete && !b.incomplete && place.myRated && place.partnerRated)
    useEffect(()=>{
        if (!ready || !space || !session.api.subscribe) return
        let current=true
        void lookup(space,'status',place.id).then(data=>{if (current)setMark(data?.folded)})
        return ()=>{current=false}
    },[ready,space,place.id,place.version,session.api])
    if (!a || !b || !ready || !growth?.partner || !space) return null
    const fold=async()=>{
        if (busy) return
        setBusy(true)
        const result=await lookup(space,mark?'unfold':'fold',place.id)
        setError(result?.folded===undefined)
        if (result) setMark(result.folded)
        else session.refresh()
        setBusy(false)
    }
    if(mark===undefined)return null
    return <>
        <Button variant="ghost" disabled={busy} aria-pressed={mark} onClick={fold}>
            <Bookmark size={16} aria-hidden fill={mark?'currentColor':'none'}/>{mark?'후기 북마크 해제':'후기 북마크'}
        </Button>
        {error && <p role="alert">저장하지 못했어요. 다시 시도해 주세요.</p>}
    </>
}
