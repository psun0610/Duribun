import type { PetSpecies } from '../../../types'
import type { Ornament } from '../const/pet.const'

export interface TravelGearProps {
    species: PetSpecies
    item: Ornament
    view: 'front' | 'near' | 'side' | 'back'
    walking?: boolean
    behind?: boolean
}
