import type { ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'

import { useModalDismiss } from './hooks/useModalDismiss'
import styles from './Journal.module.scss'
import motion from './Modal.module.scss'

interface Props {
    steps?: number
    back?: boolean | string
    className?: string
    title: string
    close: () => void
    canDismiss?: () => boolean
    busy?: boolean
    children: ReactNode
}

export const Modal = ({title, close, canDismiss, busy = false, children, back, steps, className = ''}: Props) => {
    const {ref, dismiss, onPointerDown, onClick, handle} = useModalDismiss(close, busy, canDismiss)
    return <dialog ref={ref} className={[styles.sheet,motion.dialog,className].join(' ')} aria-label={title}
        data-back-steps={steps} onPointerDown={onPointerDown} onClick={onClick}
        onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            dismiss()
        }}>
        <span aria-hidden="true" className={motion.handle} data-busy={busy || undefined} {...handle}/>
        <header>
            {back && <button type="button" aria-label={typeof back === 'string' ? back : '상세로 돌아가기'} disabled={busy} onClick={dismiss}><ChevronLeft/></button>}
            <h2 tabIndex={-1}>{title}</h2>
            <button type="button" disabled={busy} aria-label="닫기" onClick={dismiss}><X/></button>
        </header>
        <div className={styles.stack}>{children}</div>
    </dialog>
}
