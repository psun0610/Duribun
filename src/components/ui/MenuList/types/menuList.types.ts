import type { ReactElement, ReactNode } from 'react'
import type { ButtonProps } from '../../Button'

export interface MenuListProps {
    as?: 'div' | 'section' | 'article'
    children: ReactNode
}

export interface MenuItemProps extends Omit<ButtonProps, 'variant' | 'size' | 'leftIcon' | 'rightIcon' | 'isLoading' | 'className'> {
    icon: ReactElement
    label: string
    showChevron?: boolean
}
