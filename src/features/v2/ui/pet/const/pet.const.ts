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
    backpack: {label:'데이지 백팩', anchor:'travel'},
    camera: {label:'꿀빛 카메라', anchor:'travel'},
    trailPack: {label:'오솔길 배낭', anchor:'travel'},
    filmCamera: {label:'필름 카메라', anchor:'travel'},
    starPack: {label:'별사탕 백팩', anchor:'travel'},
    peachCamera: {label:'복숭아 카메라', anchor:'travel'},
    sunglasses: {label:'선글라스', anchor:'travel'},
    cherry: {label:'체리 핀', anchor:'pin'},
    pudding: {label:'푸딩 모자', anchor:'top'},
    crown: {label:'종이 왕관', anchor:'top'},
    whiskers: {label:'우유 수염 핀', anchor:'pin'},
    rice: {label:'주먹밥 핀', anchor:'pin'},
    clover: {label:'행운 클로버', anchor:'top'},
    sticker: {label:'별 스티커', anchor:'pin'},
    tiara: {label:'보석 티아라', anchor:'top'},
} as const

export type Ornament = keyof typeof ornaments
export type Pose = 'none' | 'wave' | 'special'
export const stages = [0,60,180,360] as const
export const stageFor = (xp:number) => stages.filter(minimum => xp >= minimum).length
