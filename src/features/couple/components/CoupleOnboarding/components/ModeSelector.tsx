import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { MailOpen, Send } from 'lucide-react'

import type { ModeSelectorProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'
import { Skeleton } from '@/features/v2/ui/Skeleton'

export const ModeSelector = ({ navigate, create, busy }: ModeSelectorProps) => <>
    <p>둘만의 기록을 함께 시작해요.</p>
    <FixedBottomCTA className={shared.footer}>
        <Button variant="primary" size="lg" disabled={busy} onClick={create}>
            {busy ? <Skeleton variant="action" label={COPY.pending}/> : <><Send size={18} aria-hidden/>{COPY.create}</>}
        </Button>
        <Button variant="secondary" size="lg" disabled={busy} onClick={() => navigate('join')}>
            <MailOpen size={18} aria-hidden/>{COPY.join}
        </Button>
    </FixedBottomCTA>
</>
