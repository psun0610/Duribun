import { useState } from 'react'
import { Modal } from '../Modal'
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
    return <Modal title={growth ? '성장 미리보기' : '꾸며보기'} close={close}>
        <div className={styles.preview} role="img" aria-label={animals[species].label}>
            <PetArt species={species} count={stages[step]} item={item} key={step+item} jump/>
        </div>
        <div className={styles.options} role="group" aria-label={growth ? '성장 단계' : '소품'}>
            {growth ? stages.map((value,i) =>
                <button type="button" key={value} aria-pressed={step===i} onClick={()=>setStep(i)}>
                    {i ? (i+1)+'단계' : '처음'}
                </button>
            ) : (Object.keys(ornaments) as Ornament[]).map(id =>
                <button type="button" key={id} aria-pressed={item===id} onClick={()=>change(id)}>
                    <OrnamentIcon item={id}/>{ornaments[id].label}
                </button>
            )}
        </div>
        {!growth && <small>소품은 미리보기에서만 보여요.</small>}
        <button type="button" className={styles.primary} onClick={close}>확인</button>
    </Modal>
}
