import { ChevronRight } from 'lucide-react'
import { Button } from '../Button'
import type { MenuItemProps, MenuListProps } from './types/menuList.types'
import styles from './MenuList.module.scss'

export function MenuList({as: Group = 'div', children}: MenuListProps) {
    return <Group className={styles.group}>{children}</Group>
}

export function MenuItem({icon, label, showChevron = true, children, ...props}: MenuItemProps) {
    return <Button {...props} variant="neutral" className={styles.item}>
        {icon}
        <span>{label}</span>
        {children}
        {showChevron && <ChevronRight className={styles.chevron} aria-hidden/>}
    </Button>
}
