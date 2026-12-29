import { Button } from '@/components/ui/Button'
import { Check, CircleSlash, LockKeyhole } from 'lucide-react'
import type { RackProps } from './types/wardrobe.types'
import { OrnamentIcon } from './pet/PetArt'
import { ornaments, type Ornament } from './pet/const/pet.const'
import { collection, unclaimed, unlockLabel } from './utils/wardrobe.utils'
import s from './WardrobePage.module.scss'

export const ShopRack = ({section,item,growth,select,busy}:RackProps) => {
    const owned=section==='내 소품'
    const gifts=section==='추천'
    const items:Ornament[] = [...collection(section,growth)]
    if (owned) items.unshift('none')
    const title=gifts ? '추천 소품' : section
    return <section aria-label={title}>
        <h2>{title}</h2>
        <div className={s.rack} data-kind={section} role="group" aria-label={section}>
            {items.map(id=>{
                const locked=unlockLabel(id,growth)
                const available=unclaimed(id,growth)
                const active=growth.item===id
                return <Button variant="neutral" type="button" key={id} disabled={busy} aria-pressed={item===id}
                    aria-description={active && id==='none' ? '현재 저장된 선택' : undefined}
                    onClick={()=>select(owned && item===id?'none':id)}>
                    <span className={s.icon} data-item={id}>
                        {id==='none' ? <CircleSlash aria-hidden/> : <OrnamentIcon item={id}/>}
                        {active && <Check size={18} className={s.check} aria-hidden/>}
                    </span>
                    <span>{id==='none' ? '소품 해제' : ornaments[id].label}</span>
                    {available ? <small className={s.gift}>무료</small> :
                        locked ? <small><LockKeyhole size={12} aria-hidden/>{locked}</small> :
                        active ? id!=='none' && <small>착용 중</small> :
                        !owned && <small>보유</small>}
                </Button>
            })}
        </div>
    </section>
}
