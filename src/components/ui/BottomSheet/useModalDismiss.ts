import { motionOptions, rubberBand, sharePhoto, type PhotoOrigin } from '../motion'
import { enterPage } from './pageEntry'
import { useLayoutEffect, useRef } from 'react'
import type { MouseEvent, PointerEvent } from 'react'

const onBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return false
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    return event.clientX < left || event.clientX > right ||
        event.clientY < top || event.clientY > bottom
}

export const useModalDismiss = (
    close: () => void,
    busy: boolean,
    canDismiss?: () => boolean,
    photoOrigin?: PhotoOrigin
) => {
    const ref = useRef<HTMLDialogElement>(null)
    const origin = useRef(photoOrigin)
    const exit = useRef<Animation | null>(null)
    const dismissed = useRef(false)
    const drag = useRef<{ id: number; y: number } | null>(null)
    const backdrop = useRef<{ x: number; y: number } | null>(null)

    const reset = (node: HTMLDialogElement) => {
        drag.current = backdrop.current = null
        dismissed.current = false
        exit.current?.cancel()
        exit.current = null
        node.inert = false
        delete node.dataset.closing
        delete node.dataset.dragging
        node.style.removeProperty('translate')
    }

    useLayoutEffect(() => {
        const node = ref.current
        if (!node) return
        const opener = document.activeElement
        node.showModal()
        const entry = origin.current && (sharePhoto(node,origin.current,false) ??
            (typeof node.animate==='function' && !matchMedia('(prefers-reduced-motion: reduce)').matches ?
                node.animate([{opacity:0},{opacity:1}],motionOptions(node,'panel')) : undefined))
        const releaseEntry = enterPage(node)
        node.querySelector('h2')?.focus({ preventScroll: true })
        return () => {
            entry?.cancel()
            releaseEntry?.()
            node.close()
            reset(node)
            if (opener instanceof HTMLElement && opener.isConnected) {
                opener.focus({ preventScroll: true })
            }
        }
    }, [])

    useLayoutEffect(() => {
        // Editing can return to the details view in the same dialog. Reveal it
        // only after React has committed that replacement, never the old sheet.
        const node = ref.current
        if (!node) return
        if (dismissed.current) {
            reset(node)
            node.querySelector('h2')?.focus({ preventScroll: true })
        } else if (busy && (drag.current || exit.current)) reset(node)
    })

    const dismiss = () => {
        const node = ref.current
        if (!node?.open || busy || exit.current || dismissed.current) return
        if (canDismiss && !canDismiss()) {
            reset(node)
            return
        }
        drag.current = backdrop.current = null
        const complete = () => {
            dismissed.current = true
            close()
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || !node.animate) {
            complete()
            return
        }
        // The native dialog keeps its backdrop and focus boundary until the exit ends.
        const page = !!node.dataset.pagePath
        const slidesDown = node.dataset.placement === 'bottom' || matchMedia('(max-width: 719px)').matches
        const travel = slidesDown
            ? Math.max(0, innerHeight - node.getBoundingClientRect().top + new DOMMatrixReadOnly(getComputedStyle(node).transform === 'none' ? undefined : getComputedStyle(node).transform).m42)
            : 48
        node.dataset.closing = ''
        node.inert = true
        const current = getComputedStyle(node)
        const animation = (photoOrigin && sharePhoto(node,photoOrigin,true)) ?? node.animate(
            [
                { transform: current.transform, opacity: current.opacity },
                page ? { transform: 'translateX(100%)', opacity: 1 }
                    : { transform: 'translateY(' + travel + 'px)', opacity: slidesDown && !photoOrigin ? 1 : 0 },
            ],
            { ...motionOptions(node,page?'exit':'sheet-close'), fill: 'forwards' }
        )
        exit.current = animation
        animation.addEventListener('finish', () => {
            if (animation !== exit.current) return
            complete()
        }, {once:true})
    }

    // Require a press and click on the same backdrop. Releasing a map drag outside
    // the sheet or clicking its padding must never discard the form.
    const onPointerDown = (event: PointerEvent<HTMLDialogElement>) => {
        backdrop.current = !busy && event.button === 0 && onBackdrop(event)
            ? { x: event.clientX, y: event.clientY }
            : null
    }
    const onClick = (event: MouseEvent<HTMLDialogElement>) => {
        const start = backdrop.current
        backdrop.current = null
        if (start && onBackdrop(event) &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) < 12) dismiss()
    }

    const cancelDrag = (event: PointerEvent<HTMLSpanElement>) => {
        if (drag.current?.id === event.pointerId && ref.current) reset(ref.current)
    }
    const handle = {
        onPointerDown(event: PointerEvent<HTMLSpanElement>) {
            const node = ref.current
            if (!node || !event.isPrimary || event.button !== 0 || busy || exit.current) return
            event.preventDefault()
            event.currentTarget.setPointerCapture(event.pointerId)
            drag.current = { id: event.pointerId, y: event.clientY }
            node.dataset.dragging = ''
        },
        onPointerMove(event: PointerEvent<HTMLSpanElement>) {
            if (drag.current?.id !== event.pointerId || !ref.current) return
            const dy = event.clientY - drag.current.y
            ref.current.style.translate = '0 ' + (dy >= 0 ? dy : matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : rubberBand(dy,24)) + 'px'
        },
        onPointerUp(event: PointerEvent<HTMLSpanElement>) {
            const node = ref.current
            if (drag.current?.id !== event.pointerId || !node) return
            const distance = event.clientY - drag.current.y
            drag.current = null
            const threshold = Math.max(52, Math.min(104, node.offsetHeight * .2))
            if (distance >= threshold) dismiss()
            else reset(node)
        },
        onPointerCancel: cancelDrag,
        onLostPointerCapture: cancelDrag,
    }
    return { ref, dismiss, onPointerDown, onClick, handle }
}
