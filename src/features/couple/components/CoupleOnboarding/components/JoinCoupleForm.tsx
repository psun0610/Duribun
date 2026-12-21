import { useEffect, useRef, useState } from 'react'

import type { JoinCoupleFormProps } from '../types/coupleOnboarding.types'
import { COPY } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'

export const JoinCoupleForm = ({join, error, busy, onSave}: JoinCoupleFormProps) => {
    const [value, setValue] = useState('')
    const field = useRef<HTMLInputElement>(null)
    useEffect(() => { if (error) field.current?.focus() }, [error])
    return <form onSubmit={event => {
        event.preventDefault()
        field.current?.focus()
        onSave(value)
    }}>
        <label>
            {join ? COPY.code : COPY.name}
            <input ref={field} value={value} readOnly={busy} autoComplete="off"
                aria-invalid={!!error} aria-describedby="hint problem"
                autoCapitalize={join ? 'characters' : 'off'} spellCheck={false}
                onChange={event => setValue(event.target.value)} />
        </label>
        <small id="hint">{join ? COPY.paste : COPY.length}</small>
        {error && <p id="problem" role="alert">{error}</p>}
        <button className={shared.primary} disabled={busy}>
            {busy ? COPY.pending : join ? COPY.enter : COPY.save}
        </button>
    </form>
}
