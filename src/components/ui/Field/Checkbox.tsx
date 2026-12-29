import { Input } from './Input'
import type { CheckboxProps } from './types/field.types'

export const Checkbox = (props: CheckboxProps) => (
    <Input {...props} type="checkbox" />
)
