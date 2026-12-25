import type { EmailMode, FieldIssue } from '../types/loginPanel.types'
import { EMAIL_COPY as copy } from '../const/email.const'

export const emailMode = (value: unknown): EmailMode | undefined => {
    if (value === 'email' || value === 'signup' || value === 'forgot' || value === 'password') return value
}

export const loginPath = (next: string, mode?: EmailMode) => {
    const query = new URLSearchParams()
    if (mode) query.set('mode', mode)
    if (next !== '/app') query.set('next', next)
    return query.size ? '/login?' + query.toString() : '/login'
}

export const checkEmailFields = (mode: EmailMode, data: FormData): FieldIssue | undefined => {
    const email = String(data.get('email') ?? '').trim()
    if (mode !== 'password' && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
        return { field: 'email', message: copy.invalidEmail }
    }
    if (mode === 'forgot') return

    const password = String(data.get('password') ?? '')
    if (!password) return { field: 'password', message: copy.missingPassword }
    if (mode === 'email') return
    if (password.length < 8) return { field: 'password', message: copy.shortPassword }
    if (password !== data.get('confirm')) return { field: 'confirm', message: copy.mismatch }
}
