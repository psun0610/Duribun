import type { ButtonProps } from './types/button.types'
import { Spinner } from '../Spinner'

import styles from './Button.module.scss'

export const Button = ({
    children,
    className,
    disabled,
    isLoading = false,
    leftIcon,
    rightIcon,
    size,
    type = 'button',
    variant = 'primary',
    ...buttonProps
}: ButtonProps) => {
    const classNames = [
        styles.button,
        variant !== 'custom' && styles.control,
        variant !== 'custom' && styles[variant],
        size && styles[size],
        className,
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <button
            {...buttonProps}
            aria-busy={isLoading || buttonProps['aria-busy']}
            className={classNames}
            disabled={disabled || isLoading}
            type={type}
        >
            {isLoading ? <Spinner /> : leftIcon}
            {leftIcon || rightIcon ? <span className={styles.label}>{children}</span> : children}
            {rightIcon}
        </button>
    )
}
