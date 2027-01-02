'use client'

import { PrivacyNotice } from '@/app/privacy/PrivacyNotice'
import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { GenderField } from '../ReviewPreferences'
import type { Gender } from '../../preferences'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import Image from 'next/image'
import { useActionState, useEffect, useRef, useState } from 'react'
import { Camera, LockKeyhole, UserRound } from 'lucide-react'

import { SetupFrame } from '@/features/auth/components/SetupFrame'
import { usePrivateScreen } from '@/features/auth/usePrivateScreen'
import { todayKST, validBirthday } from '@/features/profile/utils/birthday'
import { saveProfile } from '@/features/profile/actions'
import type { ProfileSetupFormProps } from './types/profileSetupForm.types'
import { PROFILE_COPY as copy } from './const/profileSetupForm.const'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from './ProfileSetupForm.module.scss'

export const ProfileSetupForm = ({ owner, initialValues }: ProfileSetupFormProps) => {
    usePrivateScreen()
    const [email, setEmail] = useState(initialValues.email)
    const [gender,setGender]=useState<Gender|null>(null)
    const [birthDate,setBirthDate] = useState(initialValues.birthDate ?? '')
    const [name, setName] = useState(initialValues.displayName)
    const [preview, setPreview] = useState(false)
    const [selected, setSelected] = useState(false)
    const [broken, setBroken] = useState(false)
    const [state, submit, pending] = useActionState(saveProfile, {})
    const form = useRef<HTMLFormElement>(null)
    const title = useRef<HTMLHeadingElement>(null)
    const photo = initialValues.avatarUrl
    const length = [...name.trim()].length
    const tooLong = length > 20
    const problem = tooLong ? 'name' : state.error
    const isNameError = problem === 'name'
    const handleChoice = (provider: boolean) => {
        setSelected(provider)
        setPreview(false)
    }
    useEffect(() => { title.current?.focus() }, [preview])
    useEffect(() => {
        if (state.error) form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus()
    }, [state])

    const avatar = <span className={styles.avatar}>
        {(preview || selected) && !broken
            ? <Image src={photo} alt="" width={108} height={108} unoptimized
                referrerPolicy="no-referrer" onError={() => { setBroken(true); setSelected(false) }} />
            : [...name.trim()][0] || <UserRound aria-hidden size={42}/>}
    </span>

    return <SetupFrame busy={pending} back={preview ? () => setPreview(false) : undefined}>
        <h1 ref={title} tabIndex={-1}>{preview ? copy.choose : copy.title}</h1>
        {photo && !preview && !broken
            ? <Button variant="custom" className={styles.photo} aria-label={copy.edit} disabled={pending} onClick={() => setPreview(true)}>
                {avatar}
                <span className={styles.camera}><Camera aria-hidden size={17}/></span>
            </Button>
            : <div className={styles.photo}>{avatar}</div>}
        {broken && <p className={styles.failed} role="status">{copy.failedPreview}</p>}
        {preview
            ? <FixedBottomCTA className={shared.footer}>
                {!broken && <Button variant="primary" size="lg" onClick={() => handleChoice(true)}>{copy.accept}</Button>}
                <Button variant="secondary" size="lg" onClick={() => handleChoice(false)}>{copy.default}</Button>
            </FixedBottomCTA>
            : <form className={shared.form} action={submit} ref={form} aria-busy={pending}>
                <PrivacyNotice/>
                <Input type="hidden" name="owner" value={owner}/>
                <Input type="hidden" name="photo" value={selected ? 'provider' : 'default'}/>
                <div className={shared.inputs}>
                    <div className={shared.field}>
                        <div className={shared.fieldTop}>
                            <label htmlFor="nickname">{copy.nameLabel}</label>
                            <span aria-hidden className={tooLong ? shared.invalid : shared.count}>{length} / 20</span>
                        </div>
                        <Input id="nickname" name="name" autoComplete="nickname"
                            required placeholder={copy.namePlaceholder} readOnly={pending} value={name}
                            onChange={event => setName(event.target.value)}
                            aria-invalid={isNameError} aria-describedby={isNameError ? 'problem' : 'name-hint'}/>
                        <span id="name-hint" className={shared.srOnly}>{copy.nameHint}</span>
                    </div>
                    <div className={shared.field}>
                        <label htmlFor="profile-email">{copy.emailLabel}</label>
                        <div className={styles.email}>
                            <Input id="profile-email" name="email" type="email"
                                required placeholder={copy.emailPlaceholder} autoComplete="email"
                                readOnly={initialValues.isEmailDisabled || pending} value={email}
                                onChange={event => setEmail(event.target.value)} maxLength={254}
                                aria-invalid={state.error === 'email'}
                                aria-describedby={state.error === 'email' ? 'problem' : initialValues.isEmailDisabled ? 'locked' : undefined}/>
                            {initialValues.isEmailDisabled && <>
                                <LockKeyhole aria-hidden size={18}/>
                                <span className={shared.srOnly} id="locked">{copy.locked}</span>
                            </>}
                        </div>
                    </div>
                    <div className={shared.field}>
                        <label htmlFor="birth-date">생년월일</label>
                        <Input id="birth-date" type="date" autoComplete="bday" name="birthDate"
                            required min="1900-01-01" max={todayKST()} value={birthDate} readOnly={pending}
                            aria-invalid={state.error==='birthDate'} aria-describedby={state.error==='birthDate'?'problem':'birthday-privacy'}
                            onChange={event=>setBirthDate(event.target.value)}/>
                        <small id="birthday-privacy">상대에게는 생일의 월과 일만 보여요.</small>
                    </div>
                    <GenderField value={gender} change={setGender} disabled={pending}/>
                    {problem && <p role="alert" id="problem">{copy[problem]}</p>}
                </div>
                <FixedBottomCTA className={shared.footer}>
                    {state.error === 'session' ? <a className={shared.submit} href="/profile/setup">{copy.retry}</a> :
                        <Button type="submit" variant="primary" size="lg" disabled={pending || !length || tooLong || !email.trim() || !validBirthday(birthDate)}>
                            {pending ? <Skeleton variant="action" label={copy.pending}/> : copy.next}
                        </Button>}
                </FixedBottomCTA>
            </form>}
    </SetupFrame>
}
