import { ChevronRight, MailOpen, Send } from 'lucide-react'

import type { ModeSelectorProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from '../CoupleOnboarding.module.scss'

export const ModeSelector = ({ navigate }: ModeSelectorProps) => <>
    <div className={shared.inputs}>
        <div className={styles.options}>
            <button onClick={() => navigate('create')}>
                <Send aria-hidden/>
                <span>{COPY.create}</span>
                <ChevronRight aria-hidden size={19}/>
            </button>
            <button onClick={() => navigate('join')}>
                <MailOpen aria-hidden/>
                <span>{COPY.join}</span>
                <ChevronRight aria-hidden size={19}/>
            </button>
        </div>
    </div>
    <div className={shared.footer}/>
</>
