import { Button } from '@/components/ui/Button'
import { Check, Image as Picture } from 'lucide-react'
import { useState } from 'react'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { message, unavailable } from './utils/journal.utils'
import { SaveProgress } from './SaveProgress'
import s from './Memory.module.scss'

interface Props {
    session:Session
    placeId:string
    version:number
    photo:Photo
    selected:boolean
    locked:boolean
}

export function CoverAction({session,placeId,version,photo,selected,locked}:Props) {
    const [saving,setSaving]=useState(false)
    const [error,setError]=useState('')
    const setCover=async()=>{
        if (selected || locked || saving) return
        setSaving(true)
        setError('')
        const result=await session.save('setCover',{id:placeId,photoId:photo.id,version}).catch(unavailable)
        if (!result.ok) setError(message(result))
        setSaving(false)
    }
    const label=selected?'대표 사진':'대표 사진으로 설정'
    return <div className={s.coverAction}>
        <Button variant="neutral" type="button" onClick={setCover} aria-label={label} aria-pressed={selected}
            aria-disabled={selected || locked || saving} disabled={saving}>
            <span>
                {selected ? <Check size={15} aria-hidden/> : <Picture size={15} aria-hidden/>}
                {label}
            </span>
        </Button>
        {error && <span role="alert">{error}</span>}
        {saving && <SaveProgress/>}
    </div>
}
