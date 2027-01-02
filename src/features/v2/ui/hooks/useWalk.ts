import { motionTime } from '@/components/ui/motion'
import { useLayoutEffect, useRef, useState } from 'react'
import type { Map as LibreMap } from 'maplibre-gl'

import type { PetPlayback } from './duriTouch'
import type { Marker, Pixel } from '../types/map.types'
import { MOTION_QUERY } from '../const/map.const'
import { closest, walkingStops } from '../utils/map.utils'
import { walkPoint } from '../utils/duri.utils'
import { stroll } from './stroll'
import { bindDuriTouch } from './duriTouch'

const chats=[
    ['발맞춰 볼까?', '하나, 둘!'],
    ['어디까지 갈까?', '네 옆까지!'],
    ['잠깐 쉴까?', '꼭 붙어 있자!'],
]

export const useWalk = (points:Marker[], instance:LibreMap|null, enabled:boolean, eating:boolean, paired:boolean) => {
    const [petting,setPetting]=useState<PetPlayback>()
    const [partnerPetting,setPartnerPetting]=useState<PetPlayback>()
    const note=useRef<HTMLSpanElement>(null)
    const mascot=useRef<HTMLButtonElement>(null)
    const companion=useRef<HTMLButtonElement>(null)
    const action=useRef<((at:Pixel,selected?:string)=>void) | null>(null)
    const meal=useRef<((active:boolean)=>void)|null>(null)
    const latest=useRef(points)
    const stop=useRef('')
    useLayoutEffect(()=>{latest.current=points},[points])
    useLayoutEffect(()=>{
        const element=mascot.current
        const map=element?.parentElement
        const bubble=note.current
        if (!element || !map || !bubble || !enabled || !instance) return
        const partner=companion.current
        const walkers=partner?[element,partner]:[element]
        const spread=partner?28:0
        const motion=matchMedia(MOTION_QUERY)
        const events=new AbortController()
        const controls={signal:events.signal,capture:true}
        let step=1,index=0,side=1,timer=0,settling=0,chat=0
        let nextChat=performance.now()+11000
        let visible=false, moving=false, talking=false
        let walks:Animation[]=[]
        const aim=(x:number,y:number)=>walkPoint(x,y,map.clientWidth,map.clientHeight,latest.current,spread)
        const stops=()=>latest.current.length
            ? walkingStops(latest.current,map.clientHeight).map(p=>aim(p.x,p.y+34))
            : [aim(map.clientWidth*.5,map.clientHeight-64)]
        const unavailable=()=>!visible || moving || document.hidden || element.dataset.eating ||
            document.querySelector('dialog[open]') || walkers.some(w=>w.matches(':focus-visible') || w.dataset.held || w.dataset.reaction)
        const endChat=()=>{
            if (!talking) return
            talking=false
            clearTimeout(timer)
            for (const walker of walkers) delete walker.dataset.facing
            bubble.textContent=''
            delete bubble.dataset.side
        }
        const rest=()=>{
            endChat()
            clearTimeout(timer)
            for (const walk of walks) if (walk.playState==='running') walk.pause()
            for (const walker of walkers) walker.dataset.walk='false'
        }
        const resume=()=>{
            if (moving || element.dataset.eating) return
            if (walks.some(w=>w.playState==='paused')) {
                walkers.forEach((w,i)=>{
                    if (walks[i].playState!=='paused') return
                    w.dataset.walk='true'
                    walks[i].play()
                })
            } else schedule(2400)
        }
        const interrupt=()=>{
            nextChat=performance.now()+14000
            if (talking) {endChat();schedule(2400)}
        }
        const touches=walkers.map((walker,i)=>bindDuriTouch(walker,bubble,map,()=>{
            rest()
            nextChat=performance.now()+14000
            touches[1-i]?.reset()
        },resume,i?setPartnerPetting:setPetting))
        const converse=()=>{
            if (!partner) return
            talking=true
            nextChat=performance.now()+45000
            element.dataset.facing='left'
            partner.dataset.facing='right'
            const lines=chats[chat++%chats.length]
            const first=chat%2
            touches[first].speak(lines[0],true)
            timer=window.setTimeout(()=>{
                if (unavailable()) {interrupt();return}
                touches[1-first].speak(lines[1],true)
                timer=window.setTimeout(()=>{endChat();schedule(850)},2050)
            },2050)
        }
        const schedule=(ms:number)=>{
            clearTimeout(timer)
            if (motion.matches || moving) return
            timer=window.setTimeout(()=>{
                if (unavailable()) {schedule(1500);return}
                if (partner && performance.now()>=nextChat) {converse();return}
                const positions=stops()
                if (!positions.length) return
                if (positions.length===1) {
                    const gap=Math.min(95,map.clientWidth*.25)
                    const next=aim(positions[0].x+gap*side,map.clientHeight-65)
                    side*=-1
                    go(0,next)
                    return
                }
                index=Math.max(0,latest.current.findIndex(p=>p.places[0].id===stop.current))
                if (index===0) step=1
                if (index===positions.length-1) step=-1
                go(index+step,positions[index+step])
            },ms)
        }
        const cancelWalk=()=>{
            for (const walk of walks) {walk.onfinish=null;walk.cancel()}
            walks=[]
        }
        const position=(walker:HTMLButtonElement,to:Pixel)=>{
            walker.style.left=to.x+'px'
            walker.style.top=to.y+'px'
        }
        const go=(destination:number,to:Pixel,initial=false,returning=false)=>{
            clearTimeout(timer)
            endChat()
            const from=walkers.map(w=>({x:w.offsetLeft,y:w.offsetTop}))
            cancelWalk()
            index=destination
            stop.current=latest.current[index]?.places[0].id ?? ''
            const distance=Math.hypot(from[0].x-to.x-spread,from[0].y-to.y)
            const animate=!initial && !motion.matches && distance>1 && !!element.animate
            walkers.forEach((w,i)=>{
                const end={x:to.x+(i?-spread:spread),y:to.y}
                position(w,end)
                w.style.setProperty('--dir',end.x>=from[i].x?'1':'-1')
                w.dataset.walk=String(animate)
                if (!animate) return
                const walk=stroll(w,from[i],end)
                if (returning) {
                    const style=getComputedStyle(w)
                    walk.effect?.updateTiming({delay:0,duration:Math.min(motionTime(style,'return-max'),motionTime(style,'return-min')+distance*4)})
                }
                else if (i) walk.effect?.updateTiming({duration:Number(walks[0].effect?.getTiming().duration)})
                walks.push(walk)
                walk.onfinish=()=>{
                    w.dataset.walk='false'
                    if (!i) schedule(2350)
                }
            })
            if (!animate) schedule(initial?1200:2350)
        }
        // Keep the last painted camera. At movestart MapLibre can already hold
        // the next camera. Reproject both feet on render, never on the 140ms list timer.
        const camera=()=>({center:instance.getCenter(),zoom:instance.getZoom(),width:map.clientWidth,height:map.clientHeight})
        let previous=camera()
        let offset:Pixel={x:0,y:0}
        const begin=()=>{
            if (moving) return
            clearTimeout(settling)
            interrupt()
            const x=element.offsetLeft-spread,y=element.offsetTop+56
            offset={x:x-previous.width/2,y:y-previous.height/2}
            moving=true
            rest()
            touches.forEach(t=>t.reset())
            cancelWalk()
        }
        const render=()=>{
            if (!moving) {previous=camera();return}
            const center=instance.project(previous.center)
            const scale=2**(instance.getZoom()-previous.zoom)
            walkers.forEach((w,i)=>position(w,{x:center.x+offset.x*scale+(i?-spread:spread),y:center.y+offset.y*scale-56}))
        }
        const finish=()=>{
            if (!moving) return
            render()
            moving=false
            previous=camera()
            settling=window.setTimeout(()=>{
                if (moving || element.dataset.eating || touches.some(t=>t.touching())) return
                const to=aim(element.offsetLeft-spread,element.offsetTop+34)
                go(closest(latest.current,to),to,false,true)
            },120)
        }
        meal.current=active=>{
            if (active) {touches.forEach(t=>t.reset());rest()}
            else resume()
        }
        action.current=(at,selected)=>{
            if (moving || element.dataset.eating || touches.some(t=>t.touching())) return
            clearTimeout(settling)
            const nearest=closest(latest.current,at)
            touches.forEach(t=>t.reset())
            go(nearest,selected?stops()[nearest]:aim(at.x,at.y))
        }
        const reset=()=>{
            touches.forEach(t=>t.reset())
            if (!moving) go(0,stops()[0],true)
        }
        const visibility=new IntersectionObserver(([entry])=>{
            visible=entry.isIntersecting
            if (!visible) interrupt()
        })
        visibility.observe(map)
        document.addEventListener('visibilitychange',interrupt,controls)
        document.addEventListener('pointerdown',interrupt,controls)
        document.addEventListener('keydown',interrupt,controls)
        motion.addEventListener('change',reset,controls)
        instance.on('movestart',begin)
        instance.on('render',render)
        instance.on('moveend',finish)
        index=Math.max(0,latest.current.findIndex(p=>p.places[0].id===stop.current))
        go(index,stops()[index],true)
        return ()=>{
            meal.current=null
            action.current=null
            events.abort()
            visibility.disconnect()
            instance.off('movestart',begin)
            instance.off('render',render)
            instance.off('moveend',finish)
            touches.forEach(t=>t.destroy())
            clearTimeout(timer)
            clearTimeout(settling)
            cancelWalk()
        }
    },[enabled,instance,paired])
    useLayoutEffect(()=>{meal.current?.(eating)},[eating])
    return {petting,partnerPetting,mascot,companion,note,call:(at:Pixel,selected?:string)=>action.current?.(at,selected)}
}
