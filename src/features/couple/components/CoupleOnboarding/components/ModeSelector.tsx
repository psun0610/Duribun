import { MailOpen, Send } from 'lucide-react'

import type { ModeSelectorProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'
import { Skeleton } from '@/features/v2/ui/Skeleton'

export const ModeSelector = ({ navigate, create, busy }: ModeSelectorProps) => <>
    <p>초대 코드로 두 사람을 연결해요.</p>
    <div className={shared.footer}>
        <button className={shared.submit} disabled={busy} onClick={create}>
            {busy ? <Skeleton variant="action" label={COPY.pending}/> : <><Send size={18} aria-hidden/>{COPY.create}</>}
        </button>
        <button className={shared.secondary} disabled={busy} onClick={() => navigate('join')}>
            <MailOpen size={18} aria-hidden/>{COPY.join}
        </button>
    </div>
</>
