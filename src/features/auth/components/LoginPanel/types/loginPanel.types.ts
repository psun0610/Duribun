import type { EmailState } from '@/features/auth/emailActions'

export type EmailMode = 'email' | 'signup' | 'forgot' | 'password'
export type EmailField = 'email' | 'password' | 'confirm'
export type DuriPose = 'hello' | 'trip' | 'letter'

export interface LoginPanelProps {
    hasAuthError?: boolean
    mode?: EmailMode
    next?: string
}

export interface StartDuriProps {
    pose?: DuriPose
}

export interface GreetingProps extends StartDuriProps {
    large?: boolean
}

export interface EmailPanelProps {
    mode: EmailMode
    next: string
    deliveryLimited: boolean
    initialError?: string
}

export interface EmailStepProps extends EmailPanelProps {
    restart: () => void
}

export interface EmailOutcomeProps extends EmailStepProps {
    result: EmailState
}

export interface CredentialsProps extends EmailPanelProps {
    result: EmailState
    action: (data: FormData) => void
    pending: boolean
}

export interface FieldIssue {
    field: EmailField
    message: string
}

export interface PasswordFieldProps {
    name: 'password' | 'confirm'
    label: string
    newPassword: boolean
    invalid: boolean
    busy: boolean
}
