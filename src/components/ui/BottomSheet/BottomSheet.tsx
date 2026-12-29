'use client'

import { Button } from '@/components/ui/Button'
import type { ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'

import { useSheetViewport } from './useSheetViewport'
import { useModalDismiss } from './useModalDismiss'
import styles from './BottomSheet.module.scss'

export interface BottomSheetProps {
    steps?: number
    back?: boolean | string
    onBack?: () => void
    fullMobile?: boolean
    multiStep?: boolean
    placement?: 'adaptive' | 'bottom'
    className?: string
    heading?: string
    headerAction?: ReactNode
    title: string
    close: () => void
    canDismiss?: () => boolean
    busy?: boolean
    children: ReactNode
}

export const BottomSheet = ({title, heading, headerAction, close, canDismiss, busy = false, children, back, onBack, fullMobile, multiStep = false, placement = 'adaptive', steps, className = ''}: BottomSheetProps) => {
    const {ref, dismiss, onPointerDown, onClick, handle} = useModalDismiss(close, busy, canDismiss)
    useSheetViewport(ref)
    return <dialog ref={ref} className={[styles.sheet,styles.dialog,className].join(' ')} aria-label={title}
        data-ui="bottom-sheet" data-full-mobile={fullMobile || undefined} data-multi-step={multiStep || undefined} data-placement={placement} data-back-steps={steps} onPointerDown={onPointerDown} onClick={onClick}
        onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            if (onBack && !busy) onBack()
            else dismiss()
        }}>
        {!multiStep && <span aria-hidden="true" className={styles.handle} data-busy={busy || undefined} {...handle}/>}
        <header>
            {back && <Button variant="neutral" type="button" aria-label={typeof back === 'string' ? back : '상세로 돌아가기'} disabled={busy} onClick={onBack ?? dismiss}><ChevronLeft/></Button>}
            <h2 tabIndex={-1}>{heading ?? title}</h2>
            {headerAction}
            <Button variant="neutral" type="button" disabled={busy} aria-label="닫기" onClick={dismiss}><X/></Button>
        </header>
        <div className={styles.stack}>{children}</div>
    </dialog>
}
