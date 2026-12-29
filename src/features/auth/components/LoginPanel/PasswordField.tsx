import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

import type { PasswordFieldProps } from './types/loginPanel.types'
import { EMAIL_COPY as copy } from './const/email.const'
import styles from './EmailPanel.module.scss'

export const PasswordField = ({ name, label, newPassword, invalid, busy }: PasswordFieldProps) => {
    const [visible, setVisible] = useState(false)
    const [value, setValue] = useState('')
    return (
        <div className={styles.field}>
            <label htmlFor={name}>{label}</label>
            <div>
                <Input id={name} name={name} required value={value} onChange={event => setValue(event.target.value)}
                    readOnly={busy} type={visible ? 'text' : 'password'} spellCheck={false} autoCapitalize="none"
                    autoComplete={newPassword ? 'new-password' : 'current-password'}
                    placeholder={newPassword && name === 'password' ? copy.passwordHint : undefined}
                    minLength={newPassword ? 8 : undefined} aria-invalid={invalid}
                    aria-describedby={invalid ? 'email-problem' : undefined} />
                <Button variant="ghost" size="icon" type="button" aria-pressed={visible} disabled={busy}
                    aria-label={label + (visible ? ' 숨기기' : ' 보기')} onClick={() => setVisible(!visible)}>
                    {visible ? <EyeOff aria-hidden size={21} /> : <Eye aria-hidden size={21} />}
                </Button>
            </div>
        </div>
    )
}
