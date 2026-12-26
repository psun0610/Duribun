import { useEffect, useEffectEvent, useRef, useState } from 'react'

import type { PetReaction } from '../../types'
import type { PetPlayback } from './duriTouch'
import type { Marker, Pixel } from '../types/map.types'
import { MOTION_QUERY } from '../const/map.const'
import { closest, walkingStops } from '../utils/map.utils'
import { walkPoint } from '../utils/duri.utils'
import { stroll } from './stroll'
import { bindDuriTouch } from './duriTouch'

export const useWalk = (points:Marker[], height:number, enabled:boolean, eating:boolean,reaction:PetReaction='heart') => {
    const [petting,setPetting]=useState<PetPlayback>()
    const [stop, setStop] = useState('')
    const note = useRef<HTMLSpanElement>(null)
    const mascot = useRef<HTMLButtonElement>(null)
    const action = useRef<((at:Pixel,selected?:string)=>void) | null>(null)
    const meal=useRef<((active:boolean)=>void)|null>(null)
    useEffect(()=>{meal.current?.(eating)},[eating])
    const currentPoints = useEffectEvent(()=>points)
    // Opening a sheet can resize the map when the scrollbar disappears.
    const currentIndex = useEffectEvent(()=>points.findIndex(marker=>marker.places[0].id===stop))
    const layout = points.map(m=>[m.x,m.y,m.places[0].id].join(',')).join('/')
    useEffect(()=>{
        const element=mascot.current
        const map=element?.parentElement
        const bubble=note.current
        if (!element || !map || !bubble || !enabled || !layout) return
        const targets=currentPoints()
        const positions=walkingStops(targets,height).map(p=>
            walkPoint(p.x,p.y+34,map.clientWidth,height,targets))
        const motion=matchMedia(MOTION_QUERY)
        const still=()=>motion.matches
        let step=1, index=0, side=1
        const aim=(x:number,y:number)=>walkPoint(x,y,map.clientWidth,height,targets)
        let timer:number
        let walk:Animation | undefined
        const schedule = (ms:number) => {
            window.clearTimeout(timer)
            if (still()) return
            timer=window.setTimeout(()=>{
                if (element.dataset.eating || document.hidden || !map.offsetWidth || document.querySelector('dialog[open]') ||
                    element.matches(':focus-visible')) {
                    schedule(1500)
                    return
                }
                if (positions.length===1) {
                    const gap=Math.min(95,map.clientWidth*.25)
                    const next=aim(positions[0].x+gap*side,height-65)
                    side*=-1
                    go(0,false,next)
                    return
                }
                if (index===0) step=1
                if (index===positions.length-1) step=-1
                go(index+step)
            },ms)
        }
        const go = (destination:number, initial=false, to=positions[destination]) => {
            window.clearTimeout(timer)
            const from={x:element.offsetLeft,y:element.offsetTop}
            const distance=Math.hypot(from.x-to.x,from.y-to.y)
            if (walk) {
                walk.onfinish=null
                walk.cancel()
                walk=undefined
            }
            index=destination
            delete element.dataset.arrived
            const land=()=>{
                if (!initial && !still()) element.dataset.arrived='true'
                element.dataset.walk='false'
                setStop(targets[index].places[0].id)
                schedule(initial?1200:2350)
            }
            element.style.left=to.x+'px'
            element.style.top=to.y+'px'
            element.style.setProperty('--dir',to.x>=from.x?'1':'-1')
            if (initial || distance<1 || still() || !element.animate) {
                land()
                return
            }
            element.dataset.walk='true'
            walk=stroll(element,from,to)
            walk.onfinish=land
        }
        const pause=()=>{
            window.clearTimeout(timer)
            if (walk?.playState==='running') {
                walk.pause()
            }
            element.dataset.walk='false'
        }
        const resume=()=>{
            if (walk?.playState==='paused') {
                element.dataset.walk='true'
                walk.play()
            } else schedule(2400)
        }
        const touch=bindDuriTouch(element,bubble,map,pause,resume,setPetting)
        meal.current=active=>{
            if (active) {
                touch.reset()
                pause()
            } else resume()
        }
        action.current=(at,selected)=>{
            if (element.dataset.eating || touch.touching()) return
            const nearest=closest(targets,at)
            if (selected) {
                touch.reset()
                setStop(selected)
                go(nearest)
            } else {
                touch.reset()
                go(nearest,false,aim(at.x,at.y))
            }
        }
        const reset = ()=>{touch.reset();go(index,true)}
        motion.addEventListener('change',reset)
        go(Math.max(0,currentIndex()),true)
        return ()=>{
            meal.current=null
            action.current=null
            motion.removeEventListener('change',reset)
            touch.destroy()
            window.clearTimeout(timer)
            if (walk) walk.onfinish=null
            walk?.cancel()
        }
    },[enabled,layout,height,reaction])
    return {petting,mascot,note,stop,call:(at:Pixel,selected?:string)=>action.current?.(at,selected)}
}
