import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { OrnamentIcon, PetArt, type Species } from './PetArt'
import { animals, ornaments, stages, type Ornament } from './const/pet.const'
import styles from './PetChooser.module.scss'

interface Props {
    mode: 'growth' | 'dress'
    species: Species
    item: Ornament
    change: (item: Ornament) => void
    close: () => void
}

export const PetPreview = ({mode,species,item,change,close}:Props) => {
    const [step,setStep] = useState(0)
    const growth = mode === 'growth'
    return <BottomSheet title={growth ? '성장 미리보기' : '꾸며보기'} close={close}>
        <div className={styles.preview} role="img" aria-label={animals[species].label}>
            <PetArt species={species} count={stages[step]} item={item} key={step+item} jump/>
        </div>
        <div className={styles.options} role="group" aria-label={growth ? '성장 단계' : '소품'}>
            {growth ? stages.map((value,i) =>
                <Button variant="neutral" type="button" key={value} aria-pressed={step===i} onClick={()=>setStep(i)}>
                    {(i+1)+'단계'}
                </Button>
            ) : (Object.keys(ornaments) as Ornament[]).map(id =>
                <Button variant="neutral" type="button" key={id} aria-pressed={item===id} onClick={()=>change(id)}>
                    <OrnamentIcon item={id}/>{ornaments[id].label}
                </Button>
            )}
        </div>
        {!growth && <small>받은 소품은 성장 여행에서 착용할 수 있어요.</small>}
        <BottomCTA><Button variant="primary" size="lg" type="button" className={styles.primary} onClick={close}>확인</Button></BottomCTA>
    </BottomSheet>
}
