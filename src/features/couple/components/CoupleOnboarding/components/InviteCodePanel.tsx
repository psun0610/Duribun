import { Skeleton } from '@/features/v2/ui/Skeleton'
import { useRef, useState } from 'react'
import { Copy } from 'lucide-react'

import type { InviteCodePanelProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from '../CoupleOnboarding.module.scss'

export const InviteCodePanel = ({state, busy, refresh, cancel}: InviteCodePanelProps) => {
    const field = useRef<HTMLInputElement>(null)
    const [feedback, setFeedback] = useState('')
    const handleCopy = async () => {
        if (!state.code) return
        try {
            await navigator.clipboard.writeText(state.code)
            setFeedback(COPY.copied)
        } catch {
            field.current?.focus()
            field.current?.select()
            setFeedback(COPY.manual)
        }
    }

    return <>
        <strong className={styles.team}>{state.self?.displayName}님의 초대장</strong>
        <div className={shared.inputs}>
            <div className={styles.invite}>
                <input ref={field} readOnly aria-label={COPY.code} value={state.code || ''}
                    onClick={event => event.currentTarget.select()}/>
                <button aria-label={COPY.copyLabel} disabled={busy || !state.code} onClick={handleCopy}>
                    <Copy size={18} aria-hidden/>{COPY.copy}
                </button>
            </div>
            <p role="status">{feedback || <>{COPY.send}<br/>{COPY.wait}</>}</p>
        </div>
        <div className={shared.footer}>
            <button className={shared.submit} disabled={busy} onClick={refresh}>
                {busy ? <Skeleton variant="action" label={COPY.pending}/> : COPY.refresh}
            </button>
            {state.canCancelInvite && <button className={shared.secondary} disabled={busy} onClick={cancel}>
                {COPY.cancel}
            </button>}
        </div>
    </>
}
