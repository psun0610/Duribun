import { Input } from './Input'
import { Select } from './Select'
import { Textarea } from './Textarea'
import type {
    SelectFieldProps,
    TextareaFieldProps,
    TextFieldProps,
} from './types/field.types'
import { getClassName } from './utils/field.utils'

import styles from './Field.module.scss'

export const TextField = ({
    className,
    helpText,
    inputClassName,
    label,
    ...inputProps
}: TextFieldProps) => {
    return (
        <label className={getClassName(styles.field, className)}>
            <span>{label}</span>
            <Input className={inputClassName} {...inputProps} />
            {helpText ? <p className={styles.helpText}>{helpText}</p> : null}
        </label>
    )
}

export const TextareaField = ({
    className,
    helpText,
    label,
    textareaClassName,
    ...textareaProps
}: TextareaFieldProps) => {
    return (
        <label className={getClassName(styles.field, className)}>
            <span>{label}</span>
            <Textarea
                className={getClassName(styles.textarea, textareaClassName)}
                {...textareaProps}
            />
            {helpText ? <p className={styles.helpText}>{helpText}</p> : null}
        </label>
    )
}

export const SelectField = ({
    children,
    className,
    helpText,
    label,
    selectClassName,
    ...selectProps
}: SelectFieldProps) => {
    return (
        <label className={getClassName(styles.field, className)}>
            <span>{label}</span>
            <Select aria-label={typeof label === "string" ? label : undefined} className={selectClassName} {...selectProps}>
                {children}
            </Select>
            {helpText ? <p className={styles.helpText}>{helpText}</p> : null}
        </label>
    )
}
