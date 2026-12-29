import type { InputProps } from './types/field.types'
import { NATIVE_INPUT_TYPES } from './const/field.const'
import { getClassName } from './utils/field.utils'

import styles from './Field.module.scss'

export const Input = ({ className, unstyled, ...props }: InputProps) => {
    const type = props.type?.toLowerCase() ?? 'text'
    const hasNativeStyle = unstyled || NATIVE_INPUT_TYPES.has(type)
    const control = type === 'checkbox' ? styles.checkbox : styles.control

    return (
        <input
            {...props}
            className={hasNativeStyle ? className : getClassName(control, className)}
        />
    )
}
