import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { PetReaction } from '../../types'
import { reactionDuration } from '../pet/PetReaction'

type Gesture = {id:number; x:number; y:number; held:number}
type Playback = {kind:PetReaction|'tap'; key:number}

export function useWardrobeTouch(reaction:PetReaction) {
    const [playing,setPlaying]=useState<Playback>()
    const gesture=useRef<Gesture | null>(null)
    const key=useRef(0)
    const clear=()=>{
        if (gesture.current) window.clearTimeout(gesture.current.held)
        gesture.current=null
    }
    useEffect(()=>{
        window.addEventListener('blur',clear)
        return ()=>{window.removeEventListener('blur',clear);clear()}
    },[])
    useEffect(()=>{
        if (!playing) return
        const ms=playing.kind==='tap' ? 550 : reactionDuration[playing.kind]
        const end=window.setTimeout(()=>setPlaying(undefined),ms)
        return ()=>window.clearTimeout(end)
    },[playing])
    const play=(kind:Playback['kind']=reaction)=>{
        clear()
        setPlaying({kind,key:++key.current})
    }
    const cancel=(e:PointerEvent<HTMLButtonElement>)=>{
        if (gesture.current?.id===e.pointerId) clear()
    }
    const events={
        onPointerDown(e:PointerEvent<HTMLButtonElement>) {
            if (!e.isPrimary || e.button!==0 || gesture.current || playing) return
            e.currentTarget.setPointerCapture(e.pointerId)
            gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,held:window.setTimeout(()=>play(),280)}
        },
        onPointerMove(e:PointerEvent<HTMLButtonElement>) {
            const touch=gesture.current
            if (touch?.id!==e.pointerId) return
            const dx=Math.abs(touch.x-e.clientX), dy=Math.abs(touch.y-e.clientY)
            if (dy>8 && dy>dx) clear()
            else if (dx>=6) play()
        },
        onPointerUp(e:PointerEvent<HTMLButtonElement>) {
            if (gesture.current?.id===e.pointerId) play('tap')
        },
        onPointerCancel:cancel,
        onLostPointerCapture:cancel,
    }
    return {events,play,playing,stop:()=>{clear();setPlaying(undefined)}}
}
