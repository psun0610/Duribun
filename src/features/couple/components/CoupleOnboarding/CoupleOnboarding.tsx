'use client'

import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { Heart } from 'lucide-react'

import { SetupFrame } from '@/features/auth/components/SetupFrame'
import { usePrivateScreen } from '@/features/auth/usePrivateScreen'

import { InviteCodePanel } from './components/InviteCodePanel'
import { JoinCoupleForm } from './components/JoinCoupleForm'
import { ModeSelector } from './components/ModeSelector'
import { Participant } from './components/Participant'
import type { CoupleOnboardingProps } from './types/coupleOnboarding.types'
import { COPY, POSE, TITLE } from './const/coupleOnboarding.const'
import { useCoupleOnboarding } from './hooks/useCoupleOnboarding'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from './CoupleOnboarding.module.scss'

export const CoupleOnboarding = ({ initial, run, preview, home = '/app', logout }: CoupleOnboardingProps) => {
    usePrivateScreen()
    const {incoming, accept, mode, state, error, title, busy, notice, uncertain, create, navigate, refresh, handleSave, cancel, clearError} =
        useCoupleOnboarding(initial, run, preview)
    const editing = mode === 'create' || mode === 'join'
    const canGoBack = (editing || mode === 'cancel') && !uncertain
    const handleBack = () => navigate(mode === 'cancel' ? 'waiting' : 'select')
    return <SetupFrame invitation={mode === 'waiting' && !uncertain} busy={busy} pose={POSE[mode]} logout={logout} choosing={mode === 'select'}
        back={canGoBack ? handleBack : undefined}>
        <h1 tabIndex={-1} ref={title}>{incoming?incoming.sender+'님과 연결할까요?':TITLE[mode]}</h1>
        {incoming && <>
            <p>연결하면 둘만의 데이트 기록을 함께 볼 수 있어요.</p>
            <FixedBottomCTA className={shared.footer}>
                <Button variant="primary" size="lg" onClick={accept} disabled={busy}>연인과 연결하기</Button>
                <Button variant="secondary" size="lg" onClick={()=>navigate('select')} disabled={busy}>나중에</Button>
            </FixedBottomCTA>
        </>}
        {notice && <p className={styles.notice} role="status">{notice}</p>}
        {error && (!editing || uncertain) && <p className={styles.notice} role="alert">{error}</p>}
        {uncertain && <Button variant="secondary" size="lg" disabled={busy} onClick={refresh}>
            {busy ? <Skeleton variant="action" label={COPY.pending}/> : COPY.retry}
        </Button>}
        {mode === 'select' && !uncertain && <ModeSelector busy={busy} create={create} navigate={navigate}/>}
        {editing && !incoming && <JoinCoupleForm key={mode} join={mode === 'join'} busy={busy || uncertain}
            error={uncertain ? '' : error} onEdit={clearError} onSave={handleSave}/>}
        {mode === 'waiting' && !uncertain && <InviteCodePanel key={state.coupleId} state={state}
            busy={busy} cancel={() => navigate('cancel')}/>}
        {mode === 'cancel' && !uncertain && <>
            <p className={styles.notice}>{COPY.confirm}</p>
            <FixedBottomCTA className={shared.footer}>
                <Button variant="primary" size="lg" disabled={busy} onClick={handleBack}>{COPY.keep}</Button>
                <Button variant="secondary" size="lg" disabled={busy} onClick={() => cancel('join')}>{COPY.cancelJoin}</Button>
                <Button variant="secondary" size="lg" disabled={busy} onClick={() => cancel('select')}>{COPY.cancelRestart}</Button>
            </FixedBottomCTA>
        </>}
        {mode === 'active' && <>
            {state.name && <strong className={styles.team}>{state.name}</strong>}
            <div className={styles.pair}>
                <Participant person={state.self}/>
                <Heart size={24} aria-hidden/>
                <Participant person={state.partner}/>
            </div>
            <FixedBottomCTA className={shared.footer}><a className={shared.submit} href={home}>{state.pair?.guide==='new'?'다음':COPY.home}</a></FixedBottomCTA>
        </>}
    </SetupFrame>
}
