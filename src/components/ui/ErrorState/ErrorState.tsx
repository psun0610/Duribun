'use client'

import Image from 'next/image'
import { RefreshCw, CloudOff } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../Button'
import type { ErrorStateProps } from './types/errorState.types'
import s from './ErrorState.module.scss'

export function ErrorState({message, retry, label='다시 시도하기', variant='neutral', compact=false}:ErrorStateProps) {
    const [pending,setPending]=useState(false)
    const [imageFailed, setImageFailed] = useState(false)
    if (!retry) return <p role="alert">{message}</p>
    const reload=async()=>{
        if(pending)return
        setPending(true)
        try { await retry() } finally { setPending(false) }
    }
    return <div className={s.retry} data-compact={compact || undefined}>
        {!compact && (imageFailed
            ? <CloudOff aria-hidden size={40} strokeWidth={1.5} color="var(--text-secondary)"/>
            : <Image src="/duri/cry.webp" alt="" width={80} height={90} unoptimized onError={()=>setImageFailed(true)}/>)}
        <p role="alert">{message}</p>
        <Button type="button" variant={variant} size="sm" isLoading={pending} onClick={reload}
            leftIcon={<RefreshCw size={16} aria-hidden/>}>{label}</Button>
    </div>
}
