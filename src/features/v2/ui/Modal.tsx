import { useLayoutEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

import styles from './Journal.module.scss'

interface Props {
    title: string
    close: () => void
    busy?: boolean
    children: ReactNode
}

export const Modal = ({title, close, busy, children}: Props) => {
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
    return <dialog ref={ref} className={styles.sheet} aria-label={title}
        onCancel={event => { event.preventDefault(); if (!busy) close() }}>
        <header>
            <h2 tabIndex={-1}>{title}</h2>
            <button disabled={busy} aria-label="닫기" onClick={close}><X/></button>
        </header>
        <div className={styles.stack}>{children}</div>
    </dialog>
}
