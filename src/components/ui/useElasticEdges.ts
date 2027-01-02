import { useEffect, type RefObject } from 'react'
import { reducedMotion, rubberBand } from './motion'

// Let the browser handle paging, vertical scrolling and pinch zoom.
export function useElasticEdges(track:RefObject<HTMLElement|null>) {
    useEffect(()=>{
        const rail=track.current
        if (!rail) return
        let start:Touch|undefined
        let edge:HTMLElement|undefined
        const end=()=>{
            start=undefined
            if (edge) {
                edge.style.removeProperty('translate')
                delete edge.dataset.pulling
                edge=undefined
            }
        }
        const begin=(event:TouchEvent)=>{
            end()
            if (event.touches.length!==1 || reducedMotion() || (visualViewport?.scale??1)>1) return
            const touch=event.touches[0]
            if (Math.min(touch.clientX,innerWidth-touch.clientX)>20) start=touch
        }
        const move=(event:TouchEvent)=>{
            if (!start || event.touches.length!==1) return end()
            const dx=event.touches[0].clientX-start.clientX
            const dy=event.touches[0].clientY-start.clientY
            if (!edge && Math.max(Math.abs(dx),Math.abs(dy))<6) return
            if (Math.abs(dx)<Math.abs(dy)*1.4 ||
                (dx>0 ? rail.scrollLeft>1 : rail.scrollLeft+rail.clientWidth<rail.scrollWidth-1)) return end()
            const item=dx>0 ? rail.firstElementChild : rail.lastElementChild
            if (!(item instanceof HTMLElement) || (edge && item!==edge)) return end()
            edge=item
            if (!edge.hasAttribute('data-pulling')) edge.dataset.pulling=''
            edge.style.translate=rubberBand(Math.sign(dx)*Math.max(0,Math.abs(dx)-6),Math.min(44,rail.clientWidth*.12),.36)+'px'
        }
        rail.addEventListener('touchstart',begin,{passive:true})
        rail.addEventListener('touchmove',move,{passive:true})
        rail.addEventListener('touchend',end)
        rail.addEventListener('touchcancel',end)
        return ()=>{
            end()
            rail.removeEventListener('touchstart',begin)
            rail.removeEventListener('touchmove',move)
            rail.removeEventListener('touchend',end)
            rail.removeEventListener('touchcancel',end)
        }
    },[track])
}
