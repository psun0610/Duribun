import * as React from 'react'
import type { PetSpecies as Species } from '../../types'
import style from './Buddy.module.scss'
export const Biscuit = () => <g strokeWidth="3.5" stroke="#8a501e" fill="#efb668">
    <circle r="23"/>
    <circle cx="-1" cy="-2" r="19" fill="#ffd889" stroke="none"/>
    <path d="M-17 -7Q-13 -17 -3 -18" fill="none" stroke="#fff1bb" strokeLinecap="round"/>
    <g stroke="none" fill="#854828">
        <circle cx="-7" cy="-8" r="4"/><circle cx="9" cy="-10" r="3"/>
        <circle cx="-11" cy="7" r="3.6"/><circle cx="2" cy="3" r="4.2"/>
        <circle cx="13" cy="6" r="2.7"/><circle cy="15" r="2"/>
    </g>
</g>

const mouths:Record<Species,[number,number]> = {
    cat:[86,76],dog:[87,78],hamster:[87,75],bear:[83,79],mochi:[84,96],
}

export function SnackBite({species}:{species:Species}) {
    const [x,y] = mouths[species]
    return <>
        <g transform={'translate('+x+' '+y+')'}>
            <g transform='translate(0 12)'><g className={style.cookie}><Biscuit/></g></g>
            <g className={style.paws} fill={species==='mochi'?'#fffaf1':'#fff2da'} strokeWidth="3.4">
                <ellipse cx="-19" cy="21" rx="10" ry="9"/>
                <ellipse cx="19" cy="21" rx="10" ry="9"/>
            </g>
            {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'} fill="#bf7329" stroke="none">
                <g className={style.crumb}><circle cx="13" cy="3" r="3.6"/><circle cx="21" cy="12" r="2.7"/></g>
            </g>)}
        </g>
        <path className={style.love} d="M121 45C94 28 116 14 121 29C128 14 148 28 121 45Z" stroke="white" fill="#FF6B9D" strokeWidth="3"/>
    </>
}
