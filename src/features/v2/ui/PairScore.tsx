import { PairMark } from './PairMark'
import s from './PairScore.module.scss'

export function PairScore({score, paired=true, compact=false, label}:{
    score:number
    paired?:boolean
    compact?:boolean
    label?:string
}) {
    const value=score.toFixed(1)
    const state=paired?'both':'mine'
    return <span className={s.rating} data-compact={compact || undefined} role="img"
        aria-label={(label ?? (paired?'둘의 평균':'내 별점'))+' '+value+'점'}>
        <span className={s.icon} aria-hidden data-score data-interest={state}>
            <PairMark kind="star" state={state} partner={paired}/>
        </span>
        <span className={s.value}>{value}</span>
    </span>
}
