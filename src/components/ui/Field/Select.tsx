import type { SelectProps } from './types/field.types'
import { getClassName } from './utils/field.utils'

import styles from './Field.module.scss'

export const Select = ({ className, ...props }: SelectProps) => (
    <select {...props} className={getClassName(styles.control, className)} />
)
