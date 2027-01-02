import { motionOptions } from '@/components/ui/motion'
import { useLayoutEffect, useRef } from 'react'
import type { Species } from './PetArt'
import { FoodIcon } from './FoodIcon'
import style from './Biscuit.module.scss'

export type SnackOrigin = { x:number; y:number; food?:Parameters<typeof FoodIcon>[0]['food'] }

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

export function SnackBite({from,species}:{from:SnackOrigin;species:Species}) {
    const anchor = useRef<SVGGElement>(null)
    const biscuit = useRef<SVGGElement>(null)
    const [x,y] = mouths[species]
    useLayoutEffect(()=>{
        const matrix=anchor.current?.getScreenCTM()
        const cookie=biscuit.current
        if (!matrix || !cookie || !matrix.a || !matrix.d ||
            (matchMedia('(prefers-reduced-motion: reduce)').matches)) return
        const start=new DOMPoint(from.x,from.y).matrixTransform(matrix.inverse())
        const flight=cookie.animate([
            {transform:'translate('+start.x+'px,'+start.y+'px) rotate(105deg)'},
            {transform:'translate('+start.x*.48+'px,'+Math.min(0,start.y*.3-38)+'px) rotate(40deg)',offset:.52},
            {transform:'translateY(5px) rotate(-8deg)'},
            {transform:'translateY(12px)'},
        ],motionOptions(cookie,'snack-flight'))
        return ()=>flight.cancel()
    },[from])
    return <>
        <g ref={anchor} transform={'translate('+x+' '+y+')'}>
            <g ref={biscuit} transform="translate(0 12)">
                <g className={style.cookie}>{from.food && from.food!=='cookie' ?
                    <svg x="-27" y="-27" width="54" height="54"><FoodIcon food={from.food}/></svg> : <Biscuit/>}</g>
            </g>
            <g className={style.paws} fill={species==='mochi'?'#fffaf1':'#fff2da'} strokeWidth="3.4">
                <ellipse cx="-19" cy="21" rx="10" ry="9"/>
                <ellipse cx="19" cy="21" rx="10" ry="9"/>
            </g>
            {[-1,1].map(side=><g key={side} transform={'scale('+side+' 1)'} fill="#bf7329" stroke="none">
                <g className={style.crumb}><circle cx="13" cy="3" r="3.6"/><circle cx="21" cy="12" r="2.7"/></g>
            </g>)}
        </g>
        <path className={style.love} d="M121 45C94 28 116 14 121 29C128 14 148 28 121 45Z" stroke="white" fill="var(--primary)" strokeWidth="3"/>
    </>
}
