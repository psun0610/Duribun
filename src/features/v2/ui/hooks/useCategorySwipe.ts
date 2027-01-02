import { rubberBand, reducedMotion } from '@/components/ui/motion'
import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react'

import type { Category } from '../../types'
import { categoryKeys } from '../const/journal.const'

export const useCategorySwipe = (
    category: Category, select: (key: Category) => void, surface?: RefObject<HTMLElement | null>,
) => {
    const finger = useRef<{id:number; x:number; y:number; horizontal?:boolean} | null>(null)
    const moved = useRef(false)
    const index = categoryKeys.indexOf(category)
    const change = (delta:number) => {
        const next = categoryKeys[index+delta]
        if (next) select(next)
    }
    const handleTabKey = (event: KeyboardEvent<HTMLButtonElement>, position: number) => {
        const next = position + (event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0)
        if (next === position || !categoryKeys[next]) return
        event.preventDefault()
        select(categoryKeys[next])
        event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus({ preventScroll: true })
    }
    const onPointerDown = (event:PointerEvent<HTMLDivElement>) => {
        if (!event.isPrimary) {
            finger.current = null
            moved.current = true
            const root = surface?.current ?? event.currentTarget
            root.style.removeProperty('--drag')
            return
        }
        if (event.button !== 0) return
        moved.current = false
        if (event.pointerType === 'touch' && Math.min(event.clientX, window.innerWidth - event.clientX) < 20) return
        finger.current = {id:event.pointerId,x:event.clientX,y:event.clientY}
    }
    const onPointerMove = (event:PointerEvent<HTMLDivElement>) => {
        const start = finger.current
        if (!start || start.id !== event.pointerId) return
        const x = event.clientX-start.x
        const y = event.clientY-start.y
        if (!moved.current && Math.max(Math.abs(x),Math.abs(y)) < 9) return
        moved.current = true
        start.horizontal ??= Math.abs(x) > Math.abs(y)*1.5
        if (!start.horizontal) return
        const pane = event.currentTarget
        if (!pane.hasPointerCapture(start.id)) pane.setPointerCapture(start.id)
        const distance = categoryKeys[index-Math.sign(x)] ? x : reducedMotion() ? 0 : rubberBand(x,48,.3)
        const root = surface?.current ?? pane
        root.style.setProperty('--drag',distance+'px')
    }
    const finish = (event:PointerEvent<HTMLDivElement>) => {
        const start = finger.current
        if (!start || start.id !== event.pointerId) return
        finger.current = null
        const root = surface?.current ?? event.currentTarget
        root.style.removeProperty('--drag')
        const x = event.clientX-start.x
        if (start.horizontal && event.type === 'pointerup' && Math.abs(x) >= 38) change(-Math.sign(x))
    }
    const onClickCapture = (event:MouseEvent) => {
        if (event.detail && moved.current) {
            event.preventDefault()
            event.stopPropagation()
        }
    }
    return {index,handleTabKey,handlers:{onPointerDown,onPointerMove,onPointerUp:finish,onPointerCancel:finish,
        onLostPointerCapture:(e:PointerEvent<HTMLDivElement>) => {
            // Touch capture transfers from the card to the track when a drag begins.
            if (e.target === e.currentTarget) finish(e)
        },onClickCapture,onPointerLeave:(e:PointerEvent<HTMLDivElement>) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) finish(e)
        }}}
}
