'use client'

import Image from 'next/image'
import { useActionState, useEffect, useRef, useState } from 'react'
import { Camera, UserRound } from 'lucide-react'

import { usePrivateScreen } from '@/features/auth/usePrivateScreen'
import { signOut } from '@/features/auth/actions'
import { saveProfile } from '@/features/profile/actions'
import type { ProfileSetupFormProps } from './types/profileSetupForm.types'
import { PROFILE_COPY as copy } from './const/profileSetupForm.const'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from './ProfileSetupForm.module.scss'

export const ProfileSetupForm = ({ owner, initialValues }: ProfileSetupFormProps) => {
    usePrivateScreen()
    const [email, setEmail] = useState(initialValues.email)
    const [name, setName] = useState(initialValues.displayName)
    const [preview, setPreview] = useState(false)
    const [selected, setSelected] = useState(false)
    const [broken, setBroken] = useState(false)
    const [state, submit, pending] = useActionState(saveProfile, {})
    const form = useRef<HTMLFormElement>(null)
    const title = useRef<HTMLHeadingElement>(null)
    const photo = initialValues.avatarUrl
    const handleChoice = (provider: boolean) => {
        setSelected(provider)
        setPreview(false)
    }
    useEffect(() => { title.current?.focus() }, [preview])
    useEffect(() => {
        if (state.error) form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
    }, [state])

    return <main className={shared.setup}>
        <h1 ref={title} tabIndex={-1}>{preview ? copy.choose : copy.title}</h1>
        <div className={styles.avatar}>
            {(preview || selected) && !broken
                ? <Image src={photo} alt="" width={104} height={104} unoptimized
                    referrerPolicy="no-referrer" onError={() => { setBroken(true); setSelected(false) }} />
                : [...name.trim()][0] || <UserRound aria-hidden size={42} />}
        </div>
        {preview ? <>
            <p>{broken ? copy.failedPreview : copy.preview}</p>
            <button className={shared.primary} disabled={broken} onClick={() => handleChoice(true)}>{copy.accept}</button>
            <button className={shared.soft} onClick={() => handleChoice(false)}>{copy.default}</button>
            <button onClick={() => setPreview(false)}>{copy.back}</button>
        </> : <>
            {photo && !broken ?
                <button disabled={pending} onClick={() => setPreview(true)}><Camera aria-hidden size={18}/>{copy.edit}</button>
                : <p>{broken ? copy.failedPreview : copy.defaultPhoto}</p>}
            <form action={submit} ref={form}>
                <input type="hidden" name="owner" value={owner} />
                <input type="hidden" name="photo" value={selected ? 'provider' : 'default'} />
                <label>{copy.emailLabel}
                    <input required name="email" type="email" autoComplete="email" readOnly={initialValues.isEmailDisabled || pending}
                        value={email} onChange={event => setEmail(event.target.value)}
                        aria-invalid={state.error === 'email'} aria-describedby={state.error === 'email' ? 'problem' : undefined} />
                </label>
                {initialValues.isEmailDisabled && <small>{copy.locked}</small>}
                <label>{copy.nameLabel}
                    <input required name="name" autoComplete="nickname" readOnly={pending} value={name}
                        onChange={event => setName(event.target.value)}
                        aria-invalid={state.error === 'name'} aria-describedby={state.error === 'name' ? 'problem' : undefined} />
                </label>
                <small>{copy.nameHint}</small>
                {state.error && <p id="problem" role="alert">{copy[state.error]}</p>}
                {state.error === 'session' ? <a href="/profile/setup">{copy.retry}</a> :
                    <button disabled={pending} className={shared.primary}>{pending ? copy.pending : copy.next}</button>}
            </form>
            <form action={signOut}><button disabled={pending}>{copy.logout}</button></form>
        </>}
    </main>
}
