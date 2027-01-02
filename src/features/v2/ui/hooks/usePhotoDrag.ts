import { useEffect, useRef, type PointerEvent } from 'react'

type Gesture = {
    id:number
    rail:HTMLElement
    tile:HTMLElement
    grid?:{scroll:HTMLElement;top:number;startY:number;y:number;tiles:HTMLElement[]}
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

function paintGrid(g:Gesture,first:number) {
    const {scroll,top,startY,y,tiles}=g.grid!
    const rect=scroll.getBoundingClientRect()
    const edge=72
    if(y<rect.top+edge) scroll.scrollTop-=Math.min(12,(rect.top+edge-y)/3)
    else if(y>rect.bottom-edge) scroll.scrollTop+=Math.min(12,(y-rect.bottom+edge)/3)
    const dx=g.x-g.start,dy=y-startY+scroll.scrollTop-top
    const x=g.tile.offsetLeft+dx, targetY=g.tile.offsetTop+dy
    let best=Infinity,to=g.from
    for(const [i,el] of tiles.entries()){
        const distance=Math.hypot(el.offsetLeft-x,el.offsetTop-targetY)
        if(i>=first && distance<best){best=distance;to=i}
    }
    g.tile.style.translate=dx+'px '+dy+'px'
    if(to===g.to)return
    g.to=to
    tiles.forEach((el,i)=>{
        if(el===g.tile)return
        const dest=tiles[i>g.from&&i<=to?i-1:i<g.from&&i>=to?i+1:i]
        el.style.translate=el===dest?'':(dest.offsetLeft-el.offsetLeft)+'px '+(dest.offsetTop-el.offsetTop)+'px'
    })
}

// Translate neighbours while holding
// the tile, then commit a single move on release. Cancellation has no effect.
function paint(g:Gesture,first:number) {
    if(g.grid){
        paintGrid(g,first)
        g.frame=requestAnimationFrame(()=>paint(g,first))
        return
    }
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
            const scroll=rail.closest('dialog')
            if(rail.hasAttribute('data-grid') && scroll) g.grid={
                scroll,top:scroll.scrollTop,startY:e.clientY,y:e.clientY,tiles:Array.from(rail.children) as HTMLElement[],
            }
            active.current=g
            tile.setPointerCapture(e.pointerId)
            if(e.pointerType!=='mouse' && from>=first) g.delay=window.setTimeout(()=>begin(g),290)
        },
        onPointerMove:(e:PointerEvent<HTMLButtonElement>)=>{
            const g=active.current
            if(!g || g.id!==e.pointerId) return
            g.x=e.clientX
            const dx=g.x-g.start
            if(g.grid) g.grid.y=e.clientY
            const dy=g.grid ? e.clientY-g.grid.startY : 0
            if(g.mode==='wait' && Math.hypot(dx,dy)>5) {
                clearTimeout(g.delay)
                if(e.pointerType==='mouse' && from>=first) begin(g)
                else {g.mode='scroll';swallow.current=true}
            }
            if(g.mode==='scroll'){
                if(g.grid) g.grid.scroll.scrollTop=g.grid.top-dy
                else g.rail.scrollLeft=g.left-dx
            }
        },
        onPointerUp:(e:PointerEvent<HTMLButtonElement>)=>{
            const g=active.current
            if(!g || g.id!==e.pointerId) return
            if(g.mode==='drag'){
                if(g.frame!=null) cancelAnimationFrame(g.frame)
                g.x=e.clientX
                if(g.grid)g.grid.y=e.clientY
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
