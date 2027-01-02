'use client'

import { PullRefresh } from '@/features/v2/ui/PullRefresh'
import { Button } from '@/components/ui/Button'
import type { ReactNode } from 'react'
import { ChevronLeft, X } from 'lucide-react'

import { useSheetViewport } from './useSheetViewport'
import { useModalDismiss } from './useModalDismiss'
import styles from './BottomSheet.module.scss'

export interface BottomSheetProps {
    photoOrigin?: import('../motion').PhotoOrigin
    pagePath?: string
    steps?: number
    back?: boolean | string
    onBack?: () => void
    fullMobile?: boolean
    multiStep?: boolean
    placement?: 'adaptive' | 'bottom'
    className?: string
    heading?: ReactNode
    headerAction?: ReactNode
    title: string
    close: () => void
    preventRefresh?: boolean
    canDismiss?: () => boolean
    busy?: boolean
    children: ReactNode
}

export const BottomSheet = ({photoOrigin, pagePath, preventRefresh, title, heading, headerAction, close, canDismiss, busy = false, children, back, onBack, fullMobile, multiStep = false, placement = 'adaptive', steps, className = ''}: BottomSheetProps) => {
    const {ref, dismiss, onPointerDown, onClick, handle} = useModalDismiss(close, busy, canDismiss, photoOrigin)
    useSheetViewport(ref)
    const backLabel = typeof back === 'string' ? back : pagePath ? '뒤로' : '상세로 돌아가기'
    return <dialog ref={ref} className={[styles.sheet,styles.dialog,className].join(' ')} aria-label={title}
        data-page-path={pagePath} data-shared-photo={photoOrigin ? true : undefined}
        data-ui="bottom-sheet" data-full-mobile={fullMobile || undefined} data-multi-step={multiStep || undefined} data-placement={placement} data-back-steps={steps} onPointerDown={onPointerDown} onClick={onClick}
        onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            if (onBack && !busy) onBack()
            else dismiss()
        }}>
        {!pagePath && !multiStep && <span aria-hidden="true" className={styles.handle} data-busy={busy || undefined} {...handle}/>}
        <header>
            {(back || pagePath) && <Button variant="neutral" type="button" aria-label={backLabel} disabled={busy} onClick={onBack ?? dismiss}><ChevronLeft/></Button>}
            <h2 tabIndex={-1}>{heading ?? title}</h2>
            {headerAction}
            {(!pagePath || (multiStep && back)) && <Button variant="neutral" type="button" disabled={busy} aria-label="닫기" onClick={dismiss}><X/></Button>}
            {pagePath && <PullRefresh route blocked={busy||!!preventRefresh} pending={busy} canRefresh={canDismiss}/>}
        </header>
        <div className={styles.stack}>{children}</div>
    </dialog>
}
