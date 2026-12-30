import { Star } from 'lucide-react'
import type { PointerEvent } from 'react'
import { scoreAt } from './utils/ratings'
import type { ReviewStarsProps } from './types/reviewFields.types'
import s from './Memory.module.scss'

export const ReviewStars = ({label, score, change}:ReviewStarsProps) => {
    const pick = (event: PointerEvent<HTMLDivElement>) => {
        const {left,width} = event.currentTarget.getBoundingClientRect()
        change?.(scoreAt((event.clientX-left)/width))
    }
    return <div className={s.metric}>
        <span>{label}</span>
        <div className={s.scale} tabIndex={change?0:-1} aria-disabled={!change || undefined} role="slider" aria-label={label}
            aria-valuemin={0} aria-valuemax={5} aria-valuenow={score}
            aria-valuetext={score ? score.toFixed(1)+'점' : '미선택'}
            onPointerDown={e=>{ if(change && e.button===0){e.currentTarget.setPointerCapture(e.pointerId);pick(e)} }}
            onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)) pick(e)}}
            onKeyDown={e=>{
                const values:Record<string,number> = {ArrowRight:score+.5,ArrowUp:score+.5,
                    ArrowLeft:score-.5,ArrowDown:score-.5,Home:.5,End:5}
                if(change && Object.hasOwn(values,e.key)){
                    e.preventDefault()
                    change?.(Math.min(5,Math.max(.5,values[e.key])))
                }
            }}>
            {[0,1,2,3,4].map(n=><span key={n} aria-hidden>
                <Star fill="currentColor"/>
                <Star fill="currentColor" style={{clipPath:'inset(0 '+(score>=n+1?'0':score>n?'50%':'100%')+' 0 0)'}}/>
            </span>)}
        </div>
        <b>{score?score.toFixed(1):'–'}</b>
    </div>
}
