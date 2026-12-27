import { useRef, type MouseEvent, type PointerEvent } from 'react'

import type { PodiumProps } from '../types/podium.types'
import { categoryKeys } from '../const/journal.const'

export const usePodiumSwipe = ({category,select}: Pick<PodiumProps,'category'|'select'>) => {
    const finger = useRef<{id:number; x:number; y:number; horizontal?:boolean} | null>(null)
    const moved = useRef(false)
    const index = categoryKeys.indexOf(category)
    const change = (delta:number) => {
        const next = categoryKeys[index+delta]
        if (next) select(next)
    }
    const onPointerDown = (event:PointerEvent<HTMLDivElement>) => {
        if (!event.isPrimary || event.button !== 0) return
        moved.current = false
        finger.current = {id:event.pointerId,x:event.clientX,y:event.clientY}
    }
    const onPointerMove = (event:PointerEvent<HTMLDivElement>) => {
        const start = finger.current
        if (!start || start.id !== event.pointerId) return
        const x = event.clientX-start.x
        const y = event.clientY-start.y
        if (!moved.current && Math.max(Math.abs(x),Math.abs(y)) < 9) return
        moved.current = true
        start.horizontal ??= Math.abs(x) > Math.abs(y)*1.2
        if (!start.horizontal) return
        const pane = event.currentTarget
        if (!pane.hasPointerCapture(start.id)) pane.setPointerCapture(start.id)
        const distance = categoryKeys[index-Math.sign(x)] ? x : x*0.18
        pane.style.setProperty('--drag',distance+'px')
    }
    const finish = (event:PointerEvent<HTMLDivElement>) => {
        const start = finger.current
        if (!start || start.id !== event.pointerId) return
        finger.current = null
        event.currentTarget.style.removeProperty('--drag')
        const x = event.clientX-start.x
        if (start.horizontal && event.type === 'pointerup' && Math.abs(x) >= 38) change(-Math.sign(x))
    }
    const onClickCapture = (event:MouseEvent) => {
        if (event.detail && moved.current) {
            event.preventDefault()
            event.stopPropagation()
        }
    }
    return {index,handlers:{onPointerDown,onPointerMove,onPointerUp:finish,onPointerCancel:finish,
        onLostPointerCapture:(e:PointerEvent<HTMLDivElement>) => {
            // Touch capture transfers from the card to the track when a drag begins.
            if (e.target === e.currentTarget) finish(e)
        },onClickCapture,onPointerLeave:(e:PointerEvent<HTMLDivElement>) => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) finish(e)
        }}}
}
