import { Button } from '@/components/ui/Button'
import { Star } from 'lucide-react'

import type { Result } from '../types'
import { useModalDismiss } from '@/components/ui/BottomSheet/useModalDismiss'
import { GrowthGauge } from './GrowthGauge'
import { Companion } from './Companion'
import map from './MapView.module.scss'
import shared from './Journal.module.scss'
import s from './GrowthMoment.module.scss'

interface Props {
    state: Result
    title:string
    previous:number
    close: () => void
}

export const GrowthMoment = ({state,previous,title,close}:Props) => {
    const {ref,dismiss,onPointerDown,onClick} = useModalDismiss(close,false)
    return <dialog ref={ref} className={s.moment} aria-labelledby="growth-name"
        onPointerDown={onPointerDown} onClick={onClick} onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            dismiss()
        }}>
        <div className={s.stage} aria-hidden="true">
            <div className={s.before}><Companion state={state} xp={previous}/></div>
            <div className={`${s.after} ${map.walker}`} data-greet="true"><Companion state={state}/></div>
            <Star/><Star/><Star/><Star/><Star/>
        </div>
        <p><GrowthGauge xp={state.growth?.xp ?? 0}/></p>
        <h2 id="growth-name" tabIndex={-1}>{title}</h2>
        <Button variant="neutral" className={shared.primary} onClick={dismiss}>확인</Button>
    </dialog>
}
