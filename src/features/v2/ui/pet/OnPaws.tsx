import type { PetSpecies } from '../../types'
import type { ReactNode } from 'react'

// Keep the head and its ornament on the same anchor in the profile view.
export const walkingHead = {
    cat:[10,11], dog:[10,10], hamster:[-10,10], bear:[10,10], mochi:[0,10],
} as const satisfies Record<PetSpecies,readonly [number,number]>

// The walking silhouette uses the exact profile from DURI-02.
// Translation changes the pose, not the dimensions of the head or torso.
export function OnPaws({species,tail,chest,head,ribbon}:{
    species:Exclude<PetSpecies,'mochi'>;tail?:ReactNode;chest?:ReactNode;head:ReactNode;ribbon:ReactNode
}) {
    const [headX,chin]=walkingHead[species]
    const {feet,hip,tilt,paw}={
        cat:{feet:[56,96,45,85],hip:-4,tilt:12,
            paw:<path d="M-8 4C-9 -6 7 -7 8 4L9 15C11 29 -11 29 -9 15Z"/>},
        dog:{feet:[58,97,45,84],hip:-4,tilt:4,
            paw:<path d="M-9 1Q1 -5 8 3L8 12C17 16 11 25 2 25Q-10 26 -10 16Z"/>},
        hamster:{feet:[60,92,51,80],hip:1,tilt:0,
            paw:<ellipse cy="18" rx="6" ry="6.5" fill="#ffc7a6"/>},
        bear:{feet:[59,94,44,82],hip:-3,tilt:0,
            paw:<path d="M-12 4Q0 -4 11 4L12 17C13 28 -14 28 -12 17Z"/>},
    }[species]
    return <>
        <g data-tail=""><g transform={`translate(-4 ${hip}) rotate(${tilt} 49 112)`}>{tail}</g></g>
        {[.75,.53,.25,.03].map((offset,i)=>
            <g key={offset} transform={`translate(${feet[i]} ${i<2?116:119})`}>
                <g data-paw={offset} fill={i<2?'#f4d6bd':'#fff1d8'}>{paw}</g>
            </g>)}
        <g transform={`translate(-6 ${hip})`}>{chest}</g>
        <g data-nod=""><g transform={`translate(${headX} ${chin})`}>{head}</g></g>
        <g transform={`translate(${species==='hamster'?92:102} ${chin+103}) scale(.57 .8)`}>{ribbon}</g>
    </>
}
