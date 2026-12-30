import type { ButtonVariant } from '../../Button'

export interface ErrorStateProps {
    message: string
    retry?: () => void
    label?: string
    variant?: ButtonVariant
}
