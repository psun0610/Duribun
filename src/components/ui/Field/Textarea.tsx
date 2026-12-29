import type { TextareaProps } from './types/field.types'
import { getClassName } from './utils/field.utils'

import styles from './Field.module.scss'

export const Textarea = ({ className, ...props }: TextareaProps) => (
    <textarea {...props} className={getClassName(styles.control, className)} />
)
