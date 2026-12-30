import type { ButtonProps } from '../../Button'

export interface MoreButtonProps extends Omit<ButtonProps,'children'> {
    'aria-label': string
    iconSize?: number
}
