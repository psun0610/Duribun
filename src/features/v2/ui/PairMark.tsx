import { morphMark, motionOptions } from '@/components/ui/motion'
import { useEffect, useRef } from 'react'
import { Heart, Star } from 'lucide-react'
import s from './PickRow.module.scss'

type MarkProps={kind:'heart'|'star'; state:string; partner:boolean}

export function PairMark({kind,state,partner}:MarkProps) {
    const Icon=kind==='heart'?Heart:Star
    const mark=useRef<HTMLSpanElement>(null)
    const sparks=useRef<SVGSVGElement>(null)
    const previous=useRef(state)
    useEffect(()=>{
        const joined=(kind==='star' ? previous.current!=='both' : previous.current==='partner') && state==='both'
        const changed=previous.current!==state
        previous.current=state
        if (!joined) {
            const morph=changed && kind==='heart' ? morphMark(mark.current,state==='mine') : undefined
            return ()=>morph?.cancel()
        }
        if (!mark.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const pop=mark.current?.animate([
            {transform:'scale(.87)'},{transform:'scale(1.22)',offset:.38},
            {transform:'scale(.95)',offset:.75},{transform:'scale(1)'},
        ],motionOptions(mark.current,'pair-pop'))
        const flash=sparks.current?.animate([
            {opacity:0,transform:'scale(.55)'},{opacity:1,transform:'scale(.93)',offset:.4},
            {opacity:0,transform:'scale(1.15)'},
        ],motionOptions(mark.current,'pair-flash'))
        return ()=>{ pop?.cancel(); flash?.cancel() }
    },[state,kind])
    return <>
        <span ref={mark} className={s.mark}>
            <Icon className={s.mainHeart} size={27} strokeWidth={1.8}/>
            {partner && <Icon className={s.partnerHeart} size={19} strokeWidth={2.4}/>}
        </span>
        {state==='both' && <svg ref={sparks} className={s.sparks} viewBox="-28 -28 56 56">
            <path d="M0 -5 Q.6 -.6 4 0 Q.6 .6 0 5 Q-.6 .6 -4 0 Q-.6 -.6 0 -5" transform="translate(-10 -19)"/>
            <path d="M0 -4 Q.5 -.5 3 0 Q.5 .5 0 4 Q-.5 .5 -3 0 Q-.5 -.5 0 -4" transform="translate(17 10)"/>
            <path d="M-22 -4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z M3 15l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>
        </svg>}
    </>
}
