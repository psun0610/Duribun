import { ChevronRight, Ticket, UsersRound } from 'lucide-react'
import type { ModeSelectorProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import styles from '../CoupleOnboarding.module.scss'

export const ModeSelector = ({ navigate }: ModeSelectorProps) => <>
    <p>{COPY.select}</p>
    <div className={styles.options}>
        <button aria-label={COPY.join} aria-describedby="join-hint" onClick={() => navigate('join')}>
            <Ticket aria-hidden />
            <span>{COPY.join}<small id="join-hint">{COPY.joinHint}</small></span>
            <ChevronRight aria-hidden size={18} />
        </button>
        <button aria-label={COPY.create} aria-describedby="create-hint" onClick={() => navigate('create')}>
            <UsersRound aria-hidden />
            <span>{COPY.create}<small id="create-hint">{COPY.createHint}</small></span>
            <ChevronRight aria-hidden size={18} />
        </button>
    </div>
</>
