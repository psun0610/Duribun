import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { useEffect, useRef, useState } from 'react'

import { inviteValue } from '@/features/couple/connect'
import type { JoinCoupleFormProps } from '../types/coupleOnboarding.types'
import { COPY, ERROR } from '../const/coupleOnboarding.const'
import shared from '@/features/auth/components/Setup.module.scss'
import styles from '../CoupleOnboarding.module.scss'

export const JoinCoupleForm = ({join, error, busy, onSave, onEdit}: JoinCoupleFormProps) => {
    const [value, setValue] = useState('')
    const [range, setRange] = useState({start: 0, end: 0})
    const field = useRef<HTMLInputElement>(null)
    const length = [...value.trim()].length
    const invalid = join ? !/^[A-Za-z0-9]{0,6}$/.test(value) : length > 20
    const message = invalid ? (join ? ERROR.invalid : ERROR.name) : error
    const ready = !!inviteValue(join ? 'join' : 'create', value)
    const handleEdit = (input: HTMLInputElement) => {
        if (error) onEdit()
        setValue(join ? input.value.trim() : input.value)
        if (join) setRange({start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0})
    }
    useEffect(() => {
        if (error) {
            field.current?.focus()
            if (join) field.current?.select()
        }
    }, [error, join])
    return <form className={shared.form} aria-busy={busy} onSubmit={event => {
        event.preventDefault()
        if (!busy && ready) onSave(value)
    }}>
        <div className={shared.inputs}>
            <div className={shared.field}>
                <div className={shared.fieldTop}>
                    <label htmlFor="invite-field">{join ? COPY.code : COPY.name}</label>
                    {!join && <span className={invalid ? shared.invalid : shared.count} aria-hidden>{length} / 20</span>}
                </div>
                <div className={join && !invalid ? styles.code : undefined}>
                    <Input unstyled={join && !invalid} id="invite-field" ref={field} value={value} readOnly={busy}
                        required autoComplete="off" autoCorrect="off" placeholder={join ? undefined : COPY.namePlaceholder}
                        aria-invalid={!!message} aria-describedby={message ? 'hint problem' : 'hint'}
                        autoCapitalize={join ? 'characters' : 'off'} spellCheck={false}
                        onSelect={({currentTarget: input}) => {
                            if (join) setRange({start: input.selectionStart ?? 0, end: input.selectionEnd ?? 0})
                        }}
                        onChange={event => handleEdit(event.currentTarget)}/>
                    {join && !invalid && <div className={styles.cells} aria-hidden>
                        {Array.from({length: 6}, (_, index) => <span key={index}
                            data-highlight={range.start <= index && index < range.end}
                            data-caret={range.start === range.end && index === Math.min(range.start, 5)}>
                            {value[index]?.toUpperCase()}
                        </span>)}
                    </div>}
                </div>
                <span className={shared.srOnly} id="hint">{join ? COPY.paste : COPY.length}</span>
            </div>
            {message && <p id="problem" role="alert">{message}</p>}
        </div>
        <div className={shared.footer}>
            <Button type="submit" variant="primary" size="lg" disabled={busy || !ready}>
                {busy ? <Skeleton variant="action" label={COPY.pending}/> : join ? COPY.enter : COPY.create}
            </Button>
        </div>
    </form>
}
