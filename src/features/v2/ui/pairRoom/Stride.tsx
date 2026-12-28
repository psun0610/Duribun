import { useEffect, useRef, type ReactNode } from 'react'
import type { PetSpecies } from '../../types'
import { walkingHead } from '../pet/OnPaws'
import { Back, Front, Near, Side } from '../pet/TurnArt'
import { bindSoftMotion } from './softMotion'
import type { Ornament } from '../pet/const/pet.const'
import { TravelGear } from '../pet/TravelGear'

interface Props {
    species:PetSpecies
    stage:number
    blush:string
    item:ReactNode
    ornament:Ornament
    top:boolean
    ribbon:ReactNode
    bow:ReactNode
    marks:ReactNode
}

export function Stride(props:Props) {
    const group=useRef<SVGGElement>(null)
    useEffect(()=>{
        const art=group.current
        // During a rally the ball and the paws advance on the same animation clock.
        if (art && !art.closest('[data-game=true]')) return bindSoftMotion(art,props.species)
    },[props.species])
    const {top,bow,marks,item,species,ornament}=props
    const gear={species,item:ornament,walking:true}
    const [dx,dy]=walkingHead[species]
    return <g ref={group}>
        <g data-view="front">
            <TravelGear {...gear} view="front" behind/>
            <Front {...props}/>{bow}{item}{marks}
            <TravelGear {...gear} view="front"/>
        </g>
        <g data-view="near" display="none">
            <g transform={species==='mochi' ? 'translate(0 10)' : undefined}><Near {...props}/></g>
            <TravelGear {...gear} view="near"/>
            <g data-pin="" data-top={top || undefined} transform={top?'translate(3 0)':'translate(7 3)'}>{item}</g>
        </g>
        <g data-view="side" display="none">
            <Side {...props} walking eyewear={ornament==='sunglasses' && species!=='mochi' ?
                <TravelGear {...gear} view="side"/> : undefined}/>
            {(ornament!=='sunglasses' || species==='mochi') && <TravelGear {...gear} view="side"/>}
            <g data-pin="" data-top={top || undefined} transform={`translate(${(top?6:-35)+dx} ${dy+(top?0:3)})`}>{item}</g>
        </g>
        <g data-view="back" display="none">
            <Back {...props}/>
            <TravelGear {...gear} view="back"/>
        </g>
    </g>
}
