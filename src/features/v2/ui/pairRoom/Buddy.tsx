import * as React from 'react'
import type { PetSpecies } from '../../types'
const shared={strokeLinecap:'round',strokeLinejoin:'round',fill:'#fff1d8',stroke:'#53362c'} as const
import { accessory, stageRibbon } from '../pet/PetArt'
import { PetReaction } from '../pet/PetReaction'
import { isCamera } from '../pet/TravelGear'
import { animals, ornaments, stageFor, type Ornament } from '../pet/const/pet.const'
import { SnackBite } from './Cookie'
import { Stride } from './Stride'
import s from './Buddy.module.scss'

export type BuddyMotion = 'idle'|'walk'|'happy'|'eat'|'sleep'|'jump'|'rub'
interface Props {
    species: PetSpecies
    motion?: BuddyMotion
    food?:React.ComponentProps<typeof SnackBite>['food']
    face?: 'left'|'right'
    item?: string
    stage?: 1|2|3|4
    count?: number
    pose?: string
    reaction?: string
}

export function Buddy({species,food,motion='idle',face='right',item='none',stage:level=2,count,pose='none',reaction}:Props) {
    const hat = Object.hasOwn(ornaments,item) ? item as Ornament : 'none'
    const stage = count==null ? level : stageFor(count)
    const chosenPose = pose==='wave'||pose==='special' ? pose : 'none'
    const gesture = reaction==='wiggle'||reaction==='spin'||reaction==='heart' ? reaction : null
    const [x,y] = animals[species].chest
    const ribbon = !isCamera(hat) && stageRibbon(stage)
    const bow = ribbon && <g transform={`translate(${x} ${y}) rotate(-3)`} strokeWidth="2.3">{ribbon}</g>
    const blush = ['#ffb3a7','#ffada1','#ffa49a','#ff948e'][stage-1]
    const marks = motion==='eat' && food ? <SnackBite species={species} food={food}/> : motion!=='idle' ? null :
        chosenPose==='wave' ? <path d="M132 66l9-11m-3 17 13-3" fill="none" strokeWidth="4"/> :
        chosenPose==='special' ? <g fill="#ff819e" strokeWidth="3">
            <path d="M138 54C112 39 131 28 138 39C149 27 162 41 138 54Z"/>
            <path d="M17 51C-1 41 11 32 17 40C23 31 35 42 17 51Z"/>
        </g> : null
    return <svg {...shared} viewBox="0 0 160 160" strokeWidth="3.5" aria-hidden="true" focusable="false"
        data-buddy={motion} data-species={species} data-walk={motion==='walk'} data-face={face}
        data-pose={chosenPose} data-item={hat} data-stage={stage}
        data-reaction={motion==='rub'?'pet':motion==='happy'||motion==='jump'?motion:undefined}
        data-eating={motion==='eat'||undefined} className={s.art}>
        {motion==='rub' && gesture ?
        <g transform={`translate(80 145) scale(${1/([.76,.84,.92,1][stage-1]??1)}) translate(-80 -145)`}>
            <PetReaction species={species} count={count??[0,60,180,360][stage-1]} item={hat}
                pose={chosenPose} reaction={gesture} held onDone={()=>{}}/>
        </g> : <g className={s.figure}>
            <Stride key={species+hat} species={species} stage={stage} blush={blush} bow={bow}
                ribbon={ribbon} item={accessory(species,hat)} ornament={hat}
                top={hat!=='none' && ornaments[hat].anchor==='top'} marks={marks}/>
        </g>}
    </svg>
}
