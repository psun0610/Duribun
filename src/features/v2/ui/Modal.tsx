import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'

import styles from './Journal.module.scss'

interface Props {
    back?: boolean
    className?: string
    title: string
    close: () => void
    busy?: boolean
    children: ReactNode
}

export const Modal = ({title, close, busy, children, back, className = ''}: Props) => {
    const ref = useRef<HTMLDialogElement>(null)
    useLayoutEffect(() => {
        const node = ref.current
        const opener = document.activeElement
        node?.showModal()
        node?.querySelector('h2')?.focus()
        return () => {
            node?.close()
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true})
        }
    }, [])
    return <dialog ref={ref} className={[styles.sheet,className].join(' ')} aria-label={title}
        onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            if (!busy) close()
        }}>
        <header>
            {back && <button aria-label="상세로 돌아가기" disabled={busy} onClick={close}><ChevronLeft/></button>}
            <h2 tabIndex={-1}>{title}</h2>
            <button disabled={busy} aria-label="닫기" onClick={close}><X/></button>
        </header>
        <div className={styles.stack}>{children}</div>
    </dialog>
}
