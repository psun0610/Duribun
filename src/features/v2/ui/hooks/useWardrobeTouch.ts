import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { PetReaction } from '../../types'

type Gesture = {id:number; x:number; y:number; held:number; active?:boolean}
type Playback = {kind:PetReaction|'tap'; key:number; held?:boolean}

export function useWardrobeTouch(reaction:PetReaction) {
    const [playing,setPlaying]=useState<Playback>()
    const gesture=useRef<Gesture | null>(null)
    const key=useRef(0)
    const clear=()=>{
        if (gesture.current) window.clearTimeout(gesture.current.held)
        gesture.current=null
    }
    useEffect(()=>{
        const cancel=()=>{
            if (gesture.current?.active) setPlaying(undefined)
            clear()
        }
        window.addEventListener('blur',cancel)
        return ()=>{window.removeEventListener('blur',cancel);clear()}
    },[])
    useEffect(()=>{
        if (playing?.kind!=='tap') return
        const end=window.setTimeout(()=>setPlaying(undefined),550)
        return ()=>window.clearTimeout(end)
    },[playing])
    const play=(kind:Playback['kind']=reaction)=>{
        clear()
        setPlaying({kind,key:++key.current})
    }
    const start=()=>{
        const touch=gesture.current
        if (!touch || touch.active) return
        window.clearTimeout(touch.held)
        touch.active=true
        setPlaying({kind:reaction,key:++key.current,held:true})
    }
    const cancel=(e:PointerEvent<HTMLButtonElement>)=>{
        if (gesture.current?.id!==e.pointerId) return
        clear()
        setPlaying(undefined)
    }
    const events={
        onPointerDown(e:PointerEvent<HTMLButtonElement>) {
            if (!e.isPrimary || e.button!==0 || gesture.current || playing) return
            e.currentTarget.setPointerCapture(e.pointerId)
            gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,held:window.setTimeout(start,280)}
        },
        onPointerMove(e:PointerEvent<HTMLButtonElement>) {
            const touch=gesture.current
            if (touch?.id!==e.pointerId || touch.active) return
            const dx=Math.abs(touch.x-e.clientX), dy=Math.abs(touch.y-e.clientY)
            if (dy>8 && dy>dx) clear()
            else if (dx>=6) start()
        },
        onPointerUp(e:PointerEvent<HTMLButtonElement>) {
            if (gesture.current?.id!==e.pointerId) return
            if (!gesture.current.active) return play('tap')
            clear()
            setPlaying(current=>current && {...current,held:false})
        },
        onPointerCancel:cancel,
        onLostPointerCapture:cancel,
    }
    return {events,play,playing,stop:()=>{clear();setPlaying(undefined)}}
}
