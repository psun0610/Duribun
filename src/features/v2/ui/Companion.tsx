import type { Result } from '../types'
import { PetArt } from './pet/PetArt'
import { PetReaction } from './pet/PetReaction'
import { Duri } from './Duri'

export function Companion({state,xp,snackFrom,walker,petting}:{petting?:boolean; state:Result; walker?:boolean; xp?:number; snackFrom?:{x:number;y:number}}) {
    const pet = state.pair?.pet
    const growth = state.growth
    if (!growth && !pet?.accepted) return <Duri count={0}/>
    if (petting && !snackFrom) return <PetReaction species={pet?.accepted ? pet.species : 'hamster'}
        count={growth?.xp ?? 0} item={growth?.item} pose={growth?.pose} reaction={growth?.reaction ?? 'heart'}/>
    return <PetArt species={pet?.accepted ? pet.species : 'hamster'} count={xp ?? growth?.xp ?? 0}
        item={growth?.item} pose={growth?.pose} snackFrom={snackFrom} walker={walker}/>
}
