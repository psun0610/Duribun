import { useEffect } from 'react'
import type { Result } from '../types'
import { PetArt } from './pet/PetArt'
import type { PetPlayback } from './hooks/duriTouch'
import { PetReaction } from './pet/PetReaction'
import { Duri } from './Duri'

export function Companion({state,xp,snackFrom,walker,petting}:{petting?:PetPlayback; state:Result; walker?:boolean; xp?:number; snackFrom?:{x:number;y:number}}) {
    const pet = state.growth?.pet ? {...state.growth.pet,accepted:true} : state.pair?.pet
    const growth = state.growth
    const fallback=!growth && !pet?.accepted
    // Older sessions have a static mascot with no reaction timeline.
    useEffect(()=>{
        if (!fallback || !petting || petting.held) return
        const timer=window.setTimeout(petting.onDone,450)
        return ()=>window.clearTimeout(timer)
    },[fallback,petting])
    if (fallback) return <Duri count={0}/>
    if (petting && !snackFrom) return <PetReaction {...petting} species={pet?.accepted ? pet.species : 'hamster'}
        count={growth?.xp ?? 0} item={growth?.item} pose={growth?.pose} reaction={growth?.reaction ?? 'heart'}/>
    return <PetArt species={pet?.accepted ? pet.species : 'hamster'} count={xp ?? growth?.xp ?? 0}
        item={growth?.item} pose={growth?.pose} snackFrom={snackFrom} walker={walker}/>
}
