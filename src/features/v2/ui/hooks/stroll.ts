import { motionTime } from '@/components/ui/motion'
import type { Pixel } from '../types/map.types'

interface Journey {travel:Animation; cycles:number; stride:number; dx:number; dy:number}
const walks=new WeakMap<HTMLButtonElement,Journey>()

export function journey(button:HTMLButtonElement) {
    const active=walks.get(button)
    const progress=active?.travel.effect?.getComputedTiming().progress ?? 0
    return {cycle:progress*(active?.cycles ?? 0), stride:active?.stride ?? 0,dx:active?.dx ?? 0,dy:active?.dy ?? 0}
}

// The supporting paw cancels out the body's horizontal movement. During
// swing it tucks behind the belly, then unfolds into the next contact.
export function footfall(cycle:number,stride:number,offset:number) {
    const phase=cycle+offset
    const t=phase-Math.floor(phase)
    const swing=Math.max(0,2*t-1)
    const swingEase=swing*swing*(3-2*swing)
    return {x:stride*(.25-t+swingEase),lift:Math.sin(swing*Math.PI)**2}
}

export function stroll(element:HTMLButtonElement, from:Pixel, to:Pixel) {
    const dx=to.x-from.x, dy=to.y-from.y
    const distance=Math.hypot(dx,dy)
    const species=element.querySelector('svg[data-walker]')?.getAttribute('data-walker')
    const stage=Number(element.querySelector('svg[data-stage]')?.getAttribute('data-stage'))
    const scale=([.76,.84,.92,1][stage-1] ?? 1)*element.clientWidth/160
    const span=species==='hamster' ? 34 : species==='bear' ? 42 : 48
    const cycles=Math.max(1,Math.ceil(distance/(scale*span || 20)))
    const stride=scale ? dx/scale/cycles : 0
    const style=getComputedStyle(element)
    const step=motionTime(style,species==='hamster'?'walk-hamster':species==='bear'?'walk-bear':'walk-step')
    const duration=Math.min(motionTime(style,'walk-max'),Math.max(motionTime(style,'walk-min'),cycles*step))
    const arc=Math.min(10,Math.abs(dx)*.085)
    const samples=20
    const route=Array.from({length:samples+1},(_,i)=>{
        const t=i/samples
        return {left:from.x+dx*t+'px',top:from.y+dy*t+arc*4*t*(1-t)+'px'}
    })
    const travel=element.animate(route,{duration,delay:motionTime(style,'walk-delay'),fill:'backwards',easing:style.getPropertyValue('--ease-stroll').trim() || 'linear'})
    walks.set(element,{travel,cycles,stride,dx,dy})
    return travel
}
