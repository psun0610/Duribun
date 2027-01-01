import type { ComponentPropsWithRef, ReactNode } from 'react'

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'neutral' | 'dark' | 'custom'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon' | 'filter' | 'text'

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
    isLoading?: boolean
    leftIcon?: ReactNode
    rightIcon?: ReactNode
    size?: ButtonSize
    variant?: ButtonVariant
}
