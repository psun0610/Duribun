'use client'

import { useState } from 'react'
import { Input } from '../Field'
import type { InviteCodeInputProps } from './types/inviteCodeInput.types'
import styles from './InviteCodeInput.module.scss'

export const InviteCodeInput = ({value,onChange,...props}:InviteCodeInputProps) => {
    const [range,setRange] = useState({start:0,end:0})
    const select = (field:HTMLInputElement) => setRange({start:field.selectionStart ?? 0,end:field.selectionEnd ?? 0})
    // Keep invalid pasted text visible for correction instead of truncating a code.
    const cells = /^[A-Za-z0-9]{0,6}$/.test(value)
    return <span className={cells ? styles.code : undefined}>
        <Input {...props} value={value} unstyled={cells} autoComplete="off" autoCorrect="off"
            autoCapitalize="characters" spellCheck={false} onSelect={event=>select(event.currentTarget)}
            onChange={event=>{select(event.currentTarget);onChange?.(event)}}/>
        {cells && <span className={styles.cells} aria-hidden>
            {Array.from({length:6},(_,index)=><span key={index}
                data-highlight={range.start<=index && index<range.end}
                data-caret={range.start===range.end && index===Math.min(range.start,5)}>
                {value[index]?.toUpperCase()}
            </span>)}
        </span>}
    </span>
}
