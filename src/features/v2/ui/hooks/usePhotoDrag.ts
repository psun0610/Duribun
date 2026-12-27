import { useEffect, useRef, type PointerEvent } from 'react'

type Gesture = {
    id:number
    rail:HTMLElement
    tile:HTMLElement
    start:number
    left:number
    x:number
    from:number
    to:number
    step:number
    mode:'wait'|'drag'|'scroll'
    delay?:number
    frame?:number
}

// One rail with fixed-width thumbnails. Translate neighbours while holding
// the tile, then commit a single move on release. Cancellation has no effect.
function paint(g:Gesture,first:number) {
    const {rail,tile,from,step,x}=g
    const box=rail.getBoundingClientRect()
    const edge=Math.min(40,box.width/4)
    const speed=Math.max(-12,Math.min(12,(x<box.left+edge ? x-box.left-edge : Math.max(0,x-box.right+edge))/3))
    if (speed) rail.scrollLeft+=speed
    const dx=x-g.start+rail.scrollLeft-g.left
    const to=Math.max(first,Math.min(rail.children.length-1,from+Math.round(dx/step)))
    tile.style.translate=dx+'px 0'
    if (to!==g.to) {
        g.to=to
        Array.from(rail.children).forEach((el,i)=>{
            if (!(el instanceof HTMLElement) || el===tile) return
            const delta=i>from && i<=to ? -step : i<from && i>=to ? step : 0
            el.style.translate=delta ? delta+'px 0' : ''
        })
    }
    g.frame=requestAnimationFrame(()=>paint(g,first))
}

function reset(g:Gesture) {
    clearTimeout(g.delay)
    if(g.frame!=null) cancelAnimationFrame(g.frame)
    delete g.rail.dataset.dragging
    delete g.tile.dataset.held
    for(const el of Array.from(g.rail.children)){
        if(el instanceof HTMLElement) el.style.translate=''
    }
}

export function usePhotoDrag(first:number,move:(from:number,to:number)=>void,disabled:boolean) {
    const active=useRef<Gesture|undefined>(undefined)
    const swallow=useRef(false)
    const cancel=()=>{
        if(active.current) reset(active.current)
        active.current=undefined
    }
    useEffect(()=>{
        window.addEventListener('blur',cancel)
        return ()=>{window.removeEventListener('blur',cancel);cancel()}
    },[disabled,first])
    const bind=(from:number)=>({
        onPointerDown:(e:PointerEvent<HTMLButtonElement>)=>{
            if(!e.isPrimary) return cancel()
            if(disabled || e.button!==0) return
            cancel()
            swallow.current=false
            const tile=e.currentTarget
            const rail=tile.parentElement!
            const g:Gesture={tile,rail,id:e.pointerId,from,to:from,mode:'wait',start:e.clientX,x:e.clientX,
                left:rail.scrollLeft,step:tile.offsetWidth+parseFloat(getComputedStyle(rail).columnGap)}
            active.current=g
            tile.setPointerCapture(e.pointerId)
            if(e.pointerType!=='mouse' && from>=first) g.delay=window.setTimeout(()=>begin(g),290)
        },
        onPointerMove:(e:PointerEvent<HTMLButtonElement>)=>{
            const g=active.current
            if(!g || g.id!==e.pointerId) return
            g.x=e.clientX
            const dx=g.x-g.start
            if(g.mode==='wait' && Math.abs(dx)>5) {
                clearTimeout(g.delay)
                if(e.pointerType==='mouse' && from>=first) begin(g)
                else {g.mode='scroll';swallow.current=true}
            }
            if(g.mode==='scroll') g.rail.scrollLeft=g.left-dx
        },
        onPointerUp:(e:PointerEvent<HTMLButtonElement>)=>{
            const g=active.current
            if(!g || g.id!==e.pointerId) return
            if(g.mode==='drag'){
                if(g.frame!=null) cancelAnimationFrame(g.frame)
                g.x=e.clientX
                paint(g,first)
            }
            cancel()
            if(g.from!==g.to) move(g.from,g.to)
        },
        onPointerCancel:cancel,
        onLostPointerCapture:cancel,
    })
    const begin=(g:Gesture)=>{
        g.mode='drag'
        swallow.current=true
        g.rail.dataset.dragging=''
        g.tile.dataset.held=''
        paint(g,first)
    }
    return {bind,cancel,swallow}
}
