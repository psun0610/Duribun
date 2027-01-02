'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Policy } from './Policy'
import s from './privacy.module.scss'

export function PrivacyNotice(){
    const [open, setOpen] = useState(false)
    return <>
        <a href="/privacy" target="_blank" rel="noopener noreferrer" className={s.notice} aria-haspopup="dialog"
            onClick={event=>{
                if(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return
                event.preventDefault()
                setOpen(true)
            }}>
            개인정보 처리방침
        </a>
        {open && createPortal(<BottomSheet title="개인정보 처리방침" close={()=>setOpen(false)}>
            <Policy embedded/>
        </BottomSheet>, document.body)}
    </>
}
