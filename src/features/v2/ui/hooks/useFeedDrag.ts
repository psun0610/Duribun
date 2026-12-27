import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react'

import type { Gesture, Point } from '../types/careRoom.types'
import { insidePet } from '../utils/careRoom.utils'

const threshold = 8
const nearby = (button:HTMLButtonElement, x:number, y:number) => insidePet(button.getBoundingClientRect(),x,y)

export function useFeedDrag(buddy:RefObject<HTMLButtonElement | null>, kind:'cookie'|'milk'|null, disabled:boolean,
    feed:(point?:Point)=>void) {
    const gesture=useRef<Gesture | null>(null)
    const suppressClick=useRef(false)

    const clear = (suppress:boolean) => {
        const drag=gesture.current
        if (!drag) return
        gesture.current=null
        suppressClick.current=suppress
        drag.button.style.transform=drag.initial
        delete drag.button.dataset.dragging
        delete drag.target.dataset.hungry
    }

    useLayoutEffect(()=>{
        if (disabled) return
        const cancel=()=>clear(true)
        const escape=(event:KeyboardEvent)=>{if (event.key==='Escape') cancel()}
        window.addEventListener('blur',cancel)
        window.addEventListener('keydown',escape)
        document.addEventListener('visibilitychange',cancel)
        return ()=>{
            cancel()
            window.removeEventListener('blur',cancel)
            window.removeEventListener('keydown',escape)
            document.removeEventListener('visibilitychange',cancel)
        }
    },[disabled,kind,buddy])

    const down = (event:PointerEvent<HTMLButtonElement>) => {
        if (disabled || !event.isPrimary || event.button!==0 || gesture.current) return
        suppressClick.current=false
        const button=event.currentTarget
        const target=buddy.current
        if (!target) return
        button.setPointerCapture(event.pointerId)
        button.dataset.dragging='true'
        const transform=getComputedStyle(button).transform
        gesture.current={
            id:event.pointerId,button,target,x:event.clientX,y:event.clientY,moved:false,
            initial:button.style.transform,transform:transform==='none'?'':transform,
        }
    }
    const move = (event:PointerEvent<HTMLButtonElement>) => {
        const drag=gesture.current
        if (!drag || drag.id!==event.pointerId) return
        const dx=event.clientX-drag.x, dy=event.clientY-drag.y
        if (!drag.moved && Math.hypot(dx,dy)<threshold) return
        drag.moved=true
        drag.button.style.transform='translate3d('+dx+'px,'+dy+'px,0) '+drag.transform
        if (nearby(drag.target,event.clientX,event.clientY)) drag.target.dataset.hungry='true'
        else delete drag.target.dataset.hungry
    }
    const up = (event:PointerEvent<HTMLButtonElement>) => {
        const drag=gesture.current
        if (!drag || drag.id!==event.pointerId) return
        const {clientX:x,clientY:y}=event
        const moved=drag.moved || Math.hypot(x-drag.x,y-drag.y)>=threshold
        const hit=moved && !disabled && buddy.current===drag.target && nearby(drag.target,x,y)
        clear(moved)
        if (hit) feed({x,y})
    }
    const cancel = (event:PointerEvent<HTMLButtonElement>) => {
        // Touch capture can transfer from a nested SVG to the food button.
        if (event.type==='lostpointercapture' && event.target!==event.currentTarget) return
        if (gesture.current?.id===event.pointerId) clear(true)
    }
    const click = (event:MouseEvent<HTMLButtonElement>) => {
        // A captured drag can still generate a click. Native keyboard clicks have no tap count.
        if (disabled || gesture.current || (suppressClick.current && event.detail!==0)) {
            event.preventDefault()
            event.stopPropagation()
            return
        }
        feed()
    }
    return {
        onPointerDown:down,onPointerMove:move,onPointerUp:up,
        onPointerCancel:cancel,onLostPointerCapture:cancel,onClick:click,
        onContextMenu:(event:MouseEvent)=>event.preventDefault(),
    }
}
