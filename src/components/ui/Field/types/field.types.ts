import type { ComponentPropsWithRef, ReactNode } from 'react'

export interface InputProps extends ComponentPropsWithRef<'input'> {
    unstyled?: boolean
}

export interface CheckboxProps extends ComponentPropsWithRef<'input'> {
    type?: 'checkbox'
}

export type SelectProps = ComponentPropsWithRef<'select'>
export type TextareaProps = ComponentPropsWithRef<'textarea'>

export interface FieldBaseProps {
    className?: string
    helpText?: string
    label: ReactNode
}

export interface TextFieldProps extends FieldBaseProps, InputProps {
    inputClassName?: string
}

export interface TextareaFieldProps extends FieldBaseProps, TextareaProps {
    textareaClassName?: string
}

export interface SelectFieldProps extends FieldBaseProps, SelectProps {
    children: ReactNode
    selectClassName?: string
}
