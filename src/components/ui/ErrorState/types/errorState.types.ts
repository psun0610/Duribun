import type { ButtonVariant } from '../../Button'

export interface ErrorStateProps {
    message: string
    compact?: boolean
    retry?: () => void
    label?: string
    variant?: ButtonVariant
}
