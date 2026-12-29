import { Button } from '@/components/ui/Button'
import { Play } from 'lucide-react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { FoodIcon } from './pet/FoodIcon'
import type { TrialSnackOfferProps } from './types/careRoom.types'
import { TRIAL_SNACK_COPY as copy } from './const/careRoom.const'
import { careDate } from './utils/careRoom.utils'
import s from './TreatShelf.module.scss'

export const TrialSnackOffer = ({snack,date}:TrialSnackOfferProps) => {
    const {stage,handlePlay,handleClose,cancel}=snack
    const {food,label}=careDate(date)
    const isPending=stage==='pending'
    const isComplete=snack.done || !snack.isEligible
    return <BottomSheet title={copy.title} className={s.dialog} close={handleClose}
        canDismiss={()=>{cancel();return true}}>
        <div className={s.offer}>
            <span className={s.snack}><FoodIcon food={food}/></span>
            <div role="status">
                <h3>{label} 주기</h3>
                {isComplete ? <p>{copy.earned}</p> : stage==='idle' ?
                    <p>{copy.offer}<br/>{copy.limit}<br/>{copy.reward}</p> :
                    <p>{copy[stage]}</p>}
            </div>
            {!isComplete && !isPending && stage!=='expired' &&
                <Button variant="neutral" type="button" className={s.start} onClick={handlePlay}>
                    <Play size={16} fill="currentColor" aria-hidden/>
                    {stage==='idle' ? copy.start : copy.retry}
                </Button>}
            <Button variant="neutral" type="button" className={s.cancel} onClick={handleClose}>
                {isPending ? copy.stop : copy.later}
            </Button>
        </div>
    </BottomSheet>
}
