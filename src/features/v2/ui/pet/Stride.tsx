import { useEffect, useRef, type ReactNode } from 'react'
import type { PetSpecies } from '../../types'
import { walkingHead } from './OnPaws'
import { Back, Front, Near, Side } from './TurnArt'
import { bindSoftMotion } from './softMotion'

interface Props {
    species:PetSpecies
    stage:number
    blush:string
    item:ReactNode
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
    const {top,bow,marks,item,species}=props
    const [dx,dy]=walkingHead[species]
    return <g ref={group}>
        <g data-view="front">
            <Front {...props}/>{bow}{item}{marks}
        </g>
        <g data-view="near" display="none">
            <g transform={species==='mochi' ? 'translate(0 10)' : undefined}><Near {...props}/></g>
            <g data-pin="" data-top={top || undefined} transform={top?'translate(3 0)':'translate(7 3)'}>{item}</g>
        </g>
        <g data-view="side" display="none">
            <Side {...props} walking/>
            <g data-pin="" data-top={top || undefined} transform={`translate(${(top?6:-35)+dx} ${dy+(top?0:3)})`}>{item}</g>
        </g>
        <g data-view="back" display="none">
            <Back {...props}/>
        </g>
    </g>
}
