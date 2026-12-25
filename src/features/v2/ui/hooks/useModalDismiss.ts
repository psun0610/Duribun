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
    canDismiss?: () => boolean
) => {
    const ref = useRef<HTMLDialogElement>(null)
    const exit = useRef<Animation | null>(null)
    const drag = useRef<{ id: number; y: number } | null>(null)
    const backdrop = useRef<{ x: number; y: number } | null>(null)

    const reset = (node: HTMLDialogElement) => {
        drag.current = backdrop.current = null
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
        node.querySelector('h2')?.focus({ preventScroll: true })
        return () => {
            reset(node)
            node.close()
            if (opener instanceof HTMLElement && opener.isConnected) {
                opener.focus({ preventScroll: true })
            }
        }
    }, [])

    useLayoutEffect(() => {
        if (busy && ref.current) reset(ref.current)
    }, [busy])

    const dismiss = () => {
        const node = ref.current
        if (!node?.open || busy || exit.current) return
        if (canDismiss && !canDismiss()) {
            reset(node)
            return
        }
        if (matchMedia('(prefers-reduced-motion: reduce)').matches || !node.animate) {
            reset(node)
            close()
            return
        }
        // The native dialog keeps its backdrop and focus boundary until the exit ends.
        const travel = matchMedia('(max-width: 719px)').matches
            ? Math.max(0, innerHeight - node.getBoundingClientRect().top)
            : 48
        node.dataset.closing = ''
        node.inert = true
        const animation = node.animate(
            { transform: 'translateY(' + travel + 'px)', opacity: 0 },
            { duration: 205, easing: 'cubic-bezier(.35,0,.65,1)' }
        )
        exit.current = animation
        animation.onfinish = () => {
            if (animation !== exit.current) return
            reset(node)
            close()
        }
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
            ref.current.style.translate = '0 ' + Math.max(0, event.clientY - drag.current.y) + 'px'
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
