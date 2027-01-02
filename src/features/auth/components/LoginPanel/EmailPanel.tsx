'use client'

import { PrivacyNotice } from '@/app/privacy/PrivacyNotice'

import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { useActionState, useEffect, useRef, useState } from 'react'

import { submitEmail } from '@/features/auth/emailActions'
import { StartDuri, StartScene } from './StartScene'
import { PasswordField } from './PasswordField'
import type { CredentialsProps, EmailOutcomeProps, EmailPanelProps, EmailStepProps, FieldIssue } from './types/loginPanel.types'
import { EMAIL_COPY as copy, EMAIL_SUBMIT, EMAIL_TITLE } from './const/email.const'
import { checkEmailFields, loginPath } from './utils/email.utils'
import styles from './EmailPanel.module.scss'
import layout from './LoginPanel.module.scss'

const EmailOutcome = ({ next, mode, result, deliveryLimited, restart }: EmailOutcomeProps) => {
    const [repeat, resend, pending] = useActionState(submitEmail, {})
    const updated = result.screen === 'updated'
    const verify = result.screen === 'verify'
    return (
        <>
            <p className={styles.address}>{result.email}</p>
            <p className={styles.summary}>{result.message}</p>
            {!updated && deliveryLimited && (
                <p className={styles.summary}>{verify ? copy.limited : copy.resetLimited}</p>
            )}
            <FixedBottomCTA className={styles.footer}>
                {!updated && (
                    <form action={resend} aria-busy={pending}>
                        <Input type="hidden" name="mode" value={verify ? 'resend' : 'forgot'} />
                        <Input type="hidden" name="next" value={next} />
                        <Input type="hidden" name="email" value={result.email} />
                        {repeat.error && !pending && <p role="alert">{repeat.error}</p>}
                        <span role="status">{!pending && repeat.screen && copy.sentAgain}</span>
                        <Button type="submit" variant="ghost" className={styles.retry} disabled={pending}>
                            {pending ? <Skeleton variant="action" label={copy.pending}/> : copy.retry}
                        </Button>
                    </form>
                )}
                {mode === 'email'
                    ? <Button variant="primary" size="lg" type="button" onClick={restart}>{copy.returnToLogin}</Button>
                    : <Link href={loginPath(next, 'email')} className={styles.submit}>{copy.returnToLogin}</Link>}
            </FixedBottomCTA>
        </>
    )
}

const Credentials = ({ mode, next, initialError, deliveryLimited, action, pending, result }: CredentialsProps) => {
    const [issue, setIssue] = useState<FieldIssue>()
    const [edited, setEdited] = useState(false)
    const error = useRef<HTMLParagraphElement>(null)
    const problem = issue?.message ?? (!edited && (result.error ?? initialError))
    const reset = mode === 'password'
    const signup = mode === 'signup'
    const forgot = mode === 'forgot'
    useEffect(() => {
        if (result.error) error.current?.focus()
    }, [result])
    return (
        // Keep early input and autofill in the DOM. A failed action also requests a reset.
        <form className={styles.form} action={action} aria-busy={pending} noValidate
            onReset={event => event.preventDefault()}
            onInput={() => { setIssue(undefined); setEdited(true) }}
            onSubmit={event => {
                if (pending) return event.preventDefault()
                const form = event.currentTarget
                const warning = checkEmailFields(mode, new FormData(form))
                if (warning) {
                    event.preventDefault()
                    setIssue(warning)
                    form.querySelector<HTMLInputElement>('#' + warning.field)?.focus()
                } else {
                    setIssue(undefined)
                    setEdited(false)
                }
            }}>
            <Input type="hidden" name="mode" value={mode} />
            <Input type="hidden" name="next" value={next} />
            {deliveryLimited && (signup || forgot) &&
                <p className={styles.summary}>{signup ? copy.limited : copy.resetLimited}</p>}
            <div className={styles.fields}>
                {!reset && (
                    <div className={styles.field}>
                        <label htmlFor="email">{copy.email}</label>
                        <Input type="email" id="email" name="email" required readOnly={pending}
                            autoComplete={forgot ? 'email' : 'username'} autoCapitalize="none" spellCheck={false}
                            maxLength={254} aria-invalid={issue?.field === 'email'}
                            aria-describedby={issue?.field === 'email' ? 'email-problem' : undefined} />
                    </div>
                )}
                {!forgot && <PasswordField name="password" label={reset ? copy.newPassword : copy.password}
                    newPassword={signup || reset} invalid={issue?.field === 'password'} busy={pending} />}
                {(signup || reset) && <PasswordField name="confirm" label={reset ? copy.confirmNew : copy.confirm}
                    newPassword invalid={issue?.field === 'confirm'} busy={pending} />}
                {problem && !pending && <p ref={error} tabIndex={-1} role="alert" id="email-problem">{problem}</p>}
                {reset && result.error && !pending &&
                    <Link href={loginPath(next, 'forgot')} className={styles.retry}>{copy.requestAgain}</Link>}
            </div>
            {signup && <PrivacyNotice/>}
            <FixedBottomCTA className={styles.footer}>
                <Button variant="primary" size="lg" type="submit" disabled={pending}>
                    {pending ? <Skeleton variant="action" label={copy.pending}/> : EMAIL_SUBMIT[mode]}
                </Button>
                {mode === 'email' && (
                    <div className={styles.links}>
                        <Link href={loginPath(next, 'forgot')}>{copy.forgot}</Link>
                        <Link href={loginPath(next, 'signup')}>{copy.signup}</Link>
                    </div>
                )}
            </FixedBottomCTA>
        </form>
    )
}

const EmailStep = (props: EmailStepProps) => {
    const { next, mode, restart } = props
    const [result, action, pending] = useActionState(submitEmail, {})
    const heading = useRef<HTMLHeadingElement>(null)
    const outcome = result.screen
    useEffect(() => {
        if (!outcome && document.activeElement instanceof HTMLInputElement) return
        heading.current?.focus({ preventScroll: true })
        window.scrollTo(0, 0)
    }, [outcome])
    return (
        <main className={layout.login}>
            <header className={styles.header}>
                {outcome && outcome !== 'updated'
                    ? <Button variant="ghost" size="icon" onClick={restart} aria-label="뒤로"><ChevronLeft size={20} /></Button>
                    : outcome !== 'updated' && (
                        <Link href={loginPath(next, mode === 'email' ? undefined : 'email')} aria-label="뒤로">
                            <ChevronLeft size={20} />
                        </Link>
                    )}
            </header>
            <div className={layout.stage}>
                <div className={styles.art}><StartScene /></div>
                <section className={styles.content} aria-labelledby="email-title">
                    {outcome && <StartDuri pose={outcome === 'updated' ? 'hello' : 'letter'} />}
                    <h1 id="email-title" tabIndex={-1} ref={heading}>{EMAIL_TITLE[outcome ?? mode]}</h1>
                    {outcome
                        ? <EmailOutcome {...props} result={result} />
                        : <Credentials {...props} result={result} action={action} pending={pending} />}
                    {mode !== 'signup' && <Link className={layout.privacy} href="/privacy">개인정보 처리방침</Link>}
                </section>
            </div>
        </main>
    )
}

export const EmailPanel = (props: EmailPanelProps) => {
    const [step, setStep] = useState(0)
    return <EmailStep {...props} key={step} restart={() => setStep(old => old + 1)} />
}
