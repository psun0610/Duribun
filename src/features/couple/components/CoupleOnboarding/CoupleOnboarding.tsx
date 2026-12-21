'use client'

import { Check, ChevronLeft } from 'lucide-react'
import { usePrivateScreen } from '@/features/auth/usePrivateScreen'
import { signOut } from '@/features/auth/actions'

import { InviteCodePanel } from './components/InviteCodePanel'
import { JoinCoupleForm } from './components/JoinCoupleForm'
import { ModeSelector } from './components/ModeSelector'
import type { CoupleOnboardingProps } from './types/coupleOnboarding.types'
import { COPY, TITLE } from './const/coupleOnboarding.const'
import { useCoupleOnboarding } from './hooks/useCoupleOnboarding'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from './CoupleOnboarding.module.scss'

export const CoupleOnboarding = ({ initial, run, home = '/app', logout = signOut }: CoupleOnboardingProps) => {
    usePrivateScreen()
    const {mode, state, error, title, busy, notice, uncertain, navigate, refresh, handleSave, cancel} =
        useCoupleOnboarding(initial, run)
    const editing = mode === 'create' || mode === 'join'
    return <main className={shared.setup}>
        {mode === 'active' && <span className={styles.done}><Check aria-hidden/></span>}
        <h1 tabIndex={-1} ref={title}>{TITLE[mode]}</h1>
        {notice && <p role="status">{notice}</p>}
        {error && !editing && <p role="alert">{error}</p>}
        {uncertain && <button disabled={busy} className={shared.soft} onClick={refresh}>{COPY.retry}</button>}
        {mode === 'select' && <ModeSelector navigate={navigate} />}
        {editing && <>
            <JoinCoupleForm join={mode === 'join'} busy={busy || uncertain} error={error} onSave={handleSave} />
            <button disabled={busy || uncertain} onClick={() => navigate('select')}>
                <ChevronLeft aria-hidden size={18}/>{COPY.back}
            </button>
        </>}
        {mode === 'waiting' && !uncertain && <InviteCodePanel key={state.coupleId} state={state}
            refresh={refresh} busy={busy} cancel={() => navigate('cancel')} />}
        {mode === 'cancel' && !uncertain && <>
            <p>{COPY.confirm}</p>
            <button disabled={busy} className={shared.primary} onClick={() => navigate('waiting')}>{COPY.keep}</button>
            <button disabled={busy} className={shared.soft} onClick={() => cancel('join')}>{COPY.cancelJoin}</button>
            <button disabled={busy} onClick={() => cancel('select')}>{COPY.cancelRestart}</button>
        </>}
        {mode === 'active' && <>
            <strong>{state.name}</strong>
            <div className={styles.pair}>
                {[state.self, state.partner].map((person, index) => <div key={index}>
                    <span>{[...(person?.displayName || '')][0]}</span>{person?.displayName}
                </div>)}
            </div>
            <p>{COPY.welcome}</p>
            <a className={shared.primary} href={home}>{COPY.home}</a>
        </>}
        <form action={logout}><button disabled={busy}>{COPY.logout}</button></form>
    </main>
}
