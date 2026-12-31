import * as React from 'react'
import type { PetSpecies as Species } from '../../types'
import style from './Buddy.module.scss'
import { FoodIcon } from '../pet/FoodIcon'

const mouths:Record<Species,[number,number]> = {
    cat:[86,76],dog:[87,78],hamster:[87,75],bear:[83,79],mochi:[84,96],
}

export function SnackBite({species,food}:{species:Species;food:React.ComponentProps<typeof FoodIcon>['food']}) {
    const [x,y] = mouths[species]
    return <>
        <g transform={'translate('+x+' '+y+')'}>
            <g transform='translate(0 12)'><g className={style.cookie}><svg x="-27" y="-27" width="54" height="54" data-mouth-food={food}><FoodIcon food={food}/></svg></g></g>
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
