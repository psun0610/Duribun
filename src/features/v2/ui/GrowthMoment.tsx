import { Footprints, Star } from 'lucide-react'

import type { GrowthStage } from './utils/growth.utils'
import { useModalDismiss } from './hooks/useModalDismiss'
import { Duri } from './Duri'
import map from './MapView.module.scss'
import shared from './Journal.module.scss'
import s from './GrowthMoment.module.scss'

interface Props {
    stage: GrowthStage
    close: () => void
}

export const GrowthMoment = ({stage:[count,name],close}:Props) => {
    const {ref,dismiss,onPointerDown,onClick} = useModalDismiss(close,false)
    return <dialog ref={ref} className={s.moment} aria-labelledby="growth-name" aria-describedby="growth-count"
        onPointerDown={onPointerDown} onClick={onClick} onCancel={event => {
            event.preventDefault()
            event.stopPropagation()
            dismiss()
        }}>
        <div className={s.stage} aria-hidden="true">
            <div className={s.before}><Duri count={count-1}/></div>
            <div className={`${s.after} ${map.walker}`} data-greet="true"><Duri count={count}/></div>
            <Star/><Star/><Star/><Star/><Star/>
        </div>
        <p id="growth-count"><Footprints size={18} aria-hidden="true"/>발자국 {count}개</p>
        <h2 id="growth-name" tabIndex={-1}>{name}</h2>
        <button className={shared.primary} onClick={dismiss}>확인</button>
    </dialog>
}
