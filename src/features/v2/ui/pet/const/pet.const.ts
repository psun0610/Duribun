import type { PetSpecies } from '../../../types'

export const animals = {
    dog: {label:'강아지', pin:[111,39,25], top:[76,32,-3], chest:[88,108]},
    cat: {label:'고양이', pin:[110,34,22], top:[79,35,-4], chest:[88,108]},
    hamster: {label:'햄스터', pin:[105,36,23], top:[77,35,-4], chest:[88,108]},
    bear: {label:'곰', pin:[107,43,24], top:[77,33,-3], chest:[81,110]},
    mochi: {label:'찹쌀떡', pin:[115,54,31], top:[76,44,-3], chest:[89,111]},
} as const satisfies Record<PetSpecies, {
    label: string
    pin: readonly [number,number,number]
    top: readonly [number,number,number]
    chest: readonly [number,number]
}>

export const ornaments = {
    none: {label:'없음'},
    sprout: {label:'새싹', anchor:'top'},
    daisy: {label:'데이지', anchor:'pin'},
    berry: {label:'딸기 핀', anchor:'pin'},
    crown: {label:'왕관', anchor:'top'},
} as const

export type Ornament = keyof typeof ornaments
export const stages = [0,3,10,20] as const
