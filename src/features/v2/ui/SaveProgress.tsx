import { useId, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

import { Spinner } from '@/components/ui/Spinner'
import styles from './Journal.module.scss'
import s from './SaveProgress.module.scss'

export const SaveProgress = ({message = '저장 중'}:{message?:string}) => {
    const ref = useRef<HTMLDialogElement>(null)
    const label = useId()

    useLayoutEffect(() => {
        const dialog = ref.current
        if (!dialog) return
        // A sheet can be shorter than half the viewport. Give the indicator
        // its own top layer, independent of sheet transforms and scroll.
        const viewport = window.visualViewport
        const center = () => {
            if (!viewport) return
            dialog.style.setProperty('--center-x', viewport.offsetLeft + viewport.width / 2 + 'px')
            dialog.style.setProperty('--center-y', viewport.offsetTop + viewport.height / 2 + 'px')
        }
        center()
        dialog.showModal()
        viewport?.addEventListener('resize', center)
        viewport?.addEventListener('scroll', center)
        return () => {
            viewport?.removeEventListener('resize', center)
            viewport?.removeEventListener('scroll', center)
            dialog.close()
        }
    }, [])

    return createPortal(<dialog ref={ref} className={s.overlay} aria-labelledby={label} data-back-steps="0"
        onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()}
        onKeyDown={event => event.stopPropagation()} onTouchStart={event => event.stopPropagation()}
        onTouchEnd={event => event.stopPropagation()}
        onCancel={event => {event.preventDefault(); event.stopPropagation()}}>
        <span role="status" data-save-spinner className={s.indicator}>
            <Spinner/>
            <span id={label} className={styles.sr}>{message}</span>
        </span>
    </dialog>, document.body)
}
