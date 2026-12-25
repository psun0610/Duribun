import { useEffect, useEffectEvent, useRef, useState } from 'react'

import type { Marker, Pixel } from '../types/map.types'
import { GREETINGS, MOTION_QUERY } from '../const/map.const'
import { closest, walkingStops } from '../utils/map.utils'

export const useWalk = (points:Marker[], height:number, enabled:boolean) => {
    const [stop, setStop] = useState('')
    const [greeting, setGreeting] = useState('')
    const mascot = useRef<HTMLButtonElement>(null)
    const action = useRef<{call:(at:Pixel)=>void; greet:()=>void} | null>(null)
    const currentPoints = useEffectEvent(()=>points)
    const layout = points.map(m=>[m.x,m.y,m.places[0].id].join(',')).join('/')
    useEffect(()=>{
        const element=mascot.current
        const map=element?.parentElement
        if (!element || !map || !enabled || !layout) return
        const targets=currentPoints()
        const positions=walkingStops(targets,height)
        const motion=matchMedia(MOTION_QUERY)
        let step=1, index=0, hello=0
        let timer:number, clearNote:number
        let walk:Animation | undefined
        const schedule = (ms:number) => {
            window.clearTimeout(timer)
            if (positions.length<2 || motion.matches) return
            timer=window.setTimeout(()=>{
                if (document.hidden || !map.offsetWidth || document.querySelector('dialog[open]') ||
                    element.matches(':focus-visible')) {
                    schedule(1500)
                    return
                }
                if (index===0) step=1
                if (index===positions.length-1) step=-1
                go(index+step)
            },ms)
        }
        const go = (destination:number, initial=false) => {
            window.clearTimeout(timer)
            const from={x:element.offsetLeft,y:element.offsetTop}
            const to=positions[destination]
            const distance=Math.hypot(from.x-to.x,from.y-to.y)
            walk?.cancel()
            index=destination
            const land=()=>{
                element.dataset.walk='false'
                setStop(targets[index].places[0].id)
                schedule(3000)
            }
            element.style.left=to.x+'px'
            element.style.top=to.y+'px'
            element.style.setProperty('--dir',to.x>=from.x?'1':'-1')
            if (initial || distance<1 || motion.matches || !element.animate) {
                land()
                return
            }
            const lane=Math.max(...positions.map(p=>p.y))
            const at=(p:Pixel)=>({left:p.x+'px',top:p.y+'px'})
            element.dataset.walk='true'
            walk=element.animate([at(from),at({x:from.x,y:lane}),at({x:(from.x+to.x)/2,y:lane}),at({x:to.x,y:lane}),at(to)],
                {duration:Math.min(3000,Math.max(900,distance*14)),easing:'ease-in-out'})
            walk.onfinish=land
        }
        const greet=()=>{
            setGreeting(GREETINGS[hello++ % GREETINGS.length])
            window.clearTimeout(clearNote)
            clearNote=window.setTimeout(()=>setGreeting(''),1800)
            schedule(4000)
        }
        action.current={call:at=>{
            const nearest=closest(targets,at)
            if (index===nearest) greet()
            else {
                window.clearTimeout(timer)
                go(nearest)
            }
        },greet}
        const reset = ()=>go(index,true)
        motion.addEventListener('change',reset)
        go(0,true)
        return ()=>{
            action.current=null
            motion.removeEventListener('change',reset)
            window.clearTimeout(clearNote)
            window.clearTimeout(timer)
            walk?.cancel()
        }
    },[enabled,layout,height])
    return {mascot,stop,greeting,call:(at:Pixel)=>action.current?.call(at),greet:()=>action.current?.greet()}
}
