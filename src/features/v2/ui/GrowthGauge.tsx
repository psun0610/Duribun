import { stages } from './pet/const/pet.const'
import s from './GrowthGauge.module.scss'

interface Props {
    xp:number
    max?:number
    label?:string
    compact?:boolean
}

export function GrowthGauge({xp,max=stages[stages.length-1],label='두리 성장',compact=false}:Props) {
    const value = Math.min(max,Math.max(0,xp))
    const fraction = value/max
    const description = fraction === 1 ? '목표 달성' : fraction === 0 ? '시작 전'
        : fraction < .4 ? '자라기 시작했어요' : fraction < .7 ? '절반쯤 자랐어요' : '거의 다 자랐어요'
    return <span role="progressbar" aria-label={label} aria-valuetext={description}
        aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}
        className={compact ? s.compact : s.track}>
        <span style={{width:fraction*100+'%', minWidth:value ? 3 : 0}}/>
    </span>
}
