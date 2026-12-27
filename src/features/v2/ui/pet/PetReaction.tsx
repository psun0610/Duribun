import { useEffect, useEffectEvent, useState, type ComponentProps } from 'react'
import type { PetReaction as Reaction, PetSpecies } from '../../types'
import { accessory, PetArt, stageRibbon } from './PetArt'
import { Back, Near, Side } from './TurnArt'
import { isCamera, TravelGear } from './TravelGear'
import { ornaments, stageFor } from './const/pet.const'
import s from './PetReaction.module.scss'

const reactionDuration = {heart:1130, wiggle:1560, spin:1250} as const
const views = ['near','right','back','left','away','front'] as const
type View = typeof views[number]
const turns = {
    heart: [],
    wiggle: [100,218,309,1160,1251,1370],
    spin: [156,260,350,465,555,659],
}
const points = [[22,53],[134,35],[141,110],[35,121],[76,17]]
const outline = {strokeLinecap:'round', strokeLinejoin:'round', fill:'#fff1d8', stroke:'#53362c'} as const

function Glints({reaction}:{reaction:Reaction}) {
    return <g strokeWidth="2.5" stroke="#fffaf0">
        {points.map(([x,y],i)=><g key={x} transform={`translate(${x} ${y})`}>
            <g className={s.spark}>
                {reaction==='heart' || (reaction==='wiggle' && i===1)
                    ? <path d="M0 8C-21-5 -5-15 0-7C8-17 18-3 0 8Z" fill="#ff7299"/>
                    : <path d="M0-10Q1-1 8 0Q1 1 0 10Q-1 1-8 0Q-1-1 0-10Z" fill="#ffdb57"/>}
            </g>
        </g>)}
    </g>
}

export function ReactionIcon({species,reaction}:{species:PetSpecies; reaction:Reaction}) {
    return <svg {...outline} viewBox="-2 -8 164 164" aria-hidden="true" strokeWidth="5">
        <g transform={reaction==='spin'?'rotate(-15 80 90)':'translate(0 3)'}>
            {reaction==='wiggle' ? <Back species={species} stage={1} blush="" ribbon={null} item={null}/>
                : <PetArt species={species} count={360} motion={false}/>}
        </g>
        {reaction==='wiggle'
            ? <path d="M23 99l-11-6m12 24-11 5M137 99l11-6m-12 24 11 5" strokeWidth="6" fill="none"/>
            : <Glints reaction={reaction}/>}
        {reaction==='spin' && <path d="M20 107 Q-6 139 95 123T144 90" stroke="#ffb42e" fill="none" strokeWidth="7"/>}
    </svg>
}

type Props = Pick<ComponentProps<typeof PetArt>,'species'|'count'|'item'|'pose'> & {reaction:Reaction}

function Turning({species,count,item='none',view}:Omit<Props,'reaction'> & {view:View}) {
    const stage=stageFor(count)
    const top=item!=='none' && ornaments[item].anchor==='top'
    const props={species,stage,item:accessory(species,item),ribbon:!isCamera(item) && stageRibbon(stage),blush:''}
    const side=view==='left' || view==='right'
    const mirrored=view==='left' || view==='away'
    const dx=top ? (side?6:3) : (side?-35:view==='near'?7:-16)
    const size=[.76,.84,.92,1][stage-1] ?? .76
    return <g transform={`translate(80 145) scale(${size}) translate(-80 -145)`}>
        {view==='back' ? <>
            <g className={s.back} data-species={species}><Back {...props}/></g>
            <TravelGear species={species} item={item} view="back"/>
        </> :
            <g transform={mirrored ? 'translate(160 0) scale(-1 1)' : undefined}>
                {side ? <Side {...props}/> : <Near {...props}/>}
                <TravelGear species={species} item={item} view={side?'side':'near'}/>
                {(top || view!=='right') && <g transform={`translate(${dx} ${top?0:3})`}>{props.item}</g>}
            </g>}
    </g>
}

// Only the middle of the gesture repeats. Release finishes the current beat.
export function PetReaction({reaction,held,onDone,...pet}:Props & {held?:boolean; onDone:()=>void}) {
    const [view,setView]=useState<View>('front')
    const [loop,setLoop]=useState(false)
    const touching=useEffectEvent(()=>held)
    const done=useEffectEvent(()=>onDone())
    useEffect(()=>{
        const media=window.matchMedia('(prefers-reduced-motion: reduce)')
        const timers=new Set<number>()
        const after=(ms:number,step:()=>void)=>{
            const id=window.setTimeout(()=>{timers.delete(id);step()},ms)
            timers.add(id)
        }
        const turn=(index:number)=>{if (!media.matches) setView(views[index])}
        const beat=()=>{
            if (!touching()) {
                if (reaction==='wiggle') {
                    turn(3)
                    after(91,()=>turn(4))
                    after(210,()=>turn(5))
                }
                after(reaction==='wiggle'?400:160,done)
                return
            }
            setLoop(true)
            if (reaction==='spin') views.forEach((_,index)=>after(84*(index+1),()=>turn(index)))
            after(reaction==='spin'?510:reaction==='wiggle'?425:360,beat)
        }
        const split={wiggle:735,spin:670,heart:800}[reaction]
        turns[reaction].forEach((ms,index)=>{
            if (ms<split) after(ms,()=>turn(index))
        })
        after(split,()=>{
            if (touching()) return beat()
            turns[reaction].forEach((ms,index)=>{
                if (ms>=split) after(ms-split,()=>turn(index))
            })
            after(reactionDuration[reaction]-split,done)
        })
        const reduce=()=>setView('front')
        media.addEventListener('change',reduce)
        return ()=>{timers.forEach(id=>window.clearTimeout(id));media.removeEventListener('change',reduce)}
    },[reaction])
    return <svg {...outline} strokeWidth="3.5" viewBox="0 0 160 160" aria-hidden="true" focusable="false"
        className={s.art} data-rx={reaction} data-loop={loop || undefined}>
        <g className={s.turn} data-view={view}>
            {view==='front' ? <PetArt {...pet} motion={false}/> : <Turning {...pet} view={view}/>}
            {reaction==='spin' && <g className={s.streaks} fill="none" stroke="#fff9d9" strokeWidth="3.4">
                <path d="M35 99Q-8 119 56 122M116 91Q164 94 127 110"/>
                <path stroke="#ffd667" strokeWidth="2" d="M72 125Q113 126 137 114M12 105Q12 99 29 95"/>
            </g>}
            {reaction==='wiggle' && view==='back' &&
                <path className={s.lines} fill="none" stroke="#98574b" strokeWidth="3.3" d="M29 106l-9-3M30 115l-8 5M131 106l9-3M130 115l8 5"/>}
        </g>
        <Glints reaction={reaction}/>
    </svg>
}
