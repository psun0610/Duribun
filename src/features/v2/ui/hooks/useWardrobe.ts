import { useRef, useState } from 'react'
import type { Draft, WardrobeProps } from '../types/wardrobe.types'
import { required } from '../pet/const/rewards.const'
import { currentOutfit, differs, unclaimed, unlockLabel } from '../utils/wardrobe.utils'

export const useWardrobe = ({session,growth}:WardrobeProps) => {
    const [shop,setShop] = useState(false)
    const [map,setMap] = useState(false)
    const [draft,setDraft] = useState<Draft>()
    const [error,setError] = useState('')
    const [notice,setNotice] = useState('')
    const [claiming,setClaiming] = useState(false)
    const submitting = useRef(false)
    const current = currentOutfit(growth)
    const changed = !!draft && differs(draft,current)
    const {item,pose,reaction} = changed ? draft : current
    // Feeding, gifts and XP change the shared revision, not the outfit underneath a preview.
    const conflict = changed && draft.revision!==current.revision
    const gift = unclaimed(item,growth)
    const locked = unlockLabel(item,growth,true) || unlockLabel(pose,growth,true)
    const busy = session.busy || claiming
    const clear = () => {setNotice('');setError('')}
    const choose = (next:Partial<Omit<Draft,'revision'>>) => {
        const proposed = {...(changed ? draft : current),...next}
        setDraft(differs(proposed,current) ? proposed : undefined)
        clear()
    }
    const reset = () => {setDraft(undefined);clear()}
    const switchShop = (open:boolean) => {
        if (busy || conflict || shop===open) return
        if (!open && (gift || required(item,growth))) choose({item:current.item})
        if (open && required(pose,growth)) choose({pose:current.pose})
        clear()
        setShop(open)
    }
    const claim = async () => {
        if (!gift || !shop || busy || conflict || submitting.current || !growth.care) return
        submitting.current = true
        setClaiming(true)
        clear()
        try {
            const result = await session.save('snack',{
                coupleId:session.state.coupleId,revision:growth.revision,date:growth.care.date,kind:'gift',item:gift,
            })
            if (result.ok) setNotice('둘의 옷장에 담았어요.')
            else if (result.error==='conflict') setError('옷장이 바뀌었어요. 소품을 다시 확인해 주세요.')
            else setError('소품을 받지 못했어요. 다시 시도해 주세요.')
        } catch {
            setError('소품을 받지 못했어요. 다시 시도해 주세요.')
        } finally {
            setClaiming(false)
            submitting.current = false
        }
    }
    const save = async () => {
        if (!changed || busy || conflict || gift || locked || submitting.current) return
        submitting.current = true
        clear()
        try {
            const result = await session.save('equip',{
                coupleId:session.state.coupleId,revision:growth.revision,outfitVersion:draft.revision,item,pose,reaction,
            })
            if (result.ok) {
                reset()
                setNotice('우리 두리에 적용했어요.')
            } else if (result.error==='conflict') {
                setError('두리의 모습이 바뀌었어요. 다시 확인해 주세요.')
            } else setError('저장하지 못했어요. 다시 시도해 주세요.')
        } catch {
            setError('저장하지 못했어요. 다시 시도해 주세요.')
        } finally {submitting.current=false}
    }
    return {shop,switchShop,map,setMap,error,notice,busy,claiming,claim,gift,
        item,pose,reaction,current,changed,conflict,locked,choose,reset,save}
}
