import { Button } from '@/components/ui/Button'
import { useState } from 'react'
import Image from 'next/image'
import { Check, Clock3, Heart, Mail, Map, PawPrint } from 'lucide-react'

import type { Category } from '../types'
import type { NotebookProps } from './types/ui.types'
import { STAGES, STAMPS, categoryKeys } from './const/journal.const'
import { GrowthGauge } from './GrowthGauge'
import { Companion } from './Companion'
import { petName } from './utils/petName'
import { BottomSheet } from '@/components/ui/BottomSheet'
import styles from './Journal.module.scss'

export const Notebook = ({wardrobe,session,sheet,open,places,walking,setWalking,onMap,onDue}:NotebookProps) => {
    const [stamp,setStamp] = useState<Category>()
    const close = () => open()
    const xp = session.state.growth?.xp ?? 0
    const name=petName(session.state)
    const current = STAGES.filter(([n]) => n <= xp).at(-1)
    if (sheet === 'settings') return <BottomSheet title="홈 지도 설정" close={close}>
        <small>이 기기에만 적용돼요.</small>
        <div className={styles.menus}>
            {[true,false].map(value => <Button variant="neutral" key={String(value)} aria-pressed={value === walking}
                onClick={() => {setWalking(value);close()}}>
                {value ? <PawPrint size={18}/> : <Map size={18}/>}
                <span>{value ? '캐릭터와 산책' : '지도만 보기'}</span>
                {value === walking && <Check size={18}/>}
            </Button>)}
        </div>
    </BottomSheet>
    if (sheet === 'legend') return <BottomSheet title="도장 읽는 법" close={close}>
        <div className={styles.legend}>
            <Mail/><span>내가 후기를 남길 차례예요.</span>
            <Clock3/><span>상대 후기를 기다리고 있어요. 둘 다 작성하면 서로의 후기가 열려요.</span>
            <Heart/><span>하트 옆 숫자는 둘의 평균이에요.</span>
        </div>
        <Button variant="primary" onClick={onDue}>내 차례 보기</Button>
    </BottomSheet>
    if (sheet !== 'book') return null
    const pose = stamp && places.some(p => p.category === stamp) ? STAMPS[stamp][1] : 'hello'
    return <BottomSheet pagePath="/app/journal/book" title={name+'의 수첩'} close={close}>
        <div className={styles.pose}>{!stamp ? <span className={styles.pet}><Companion state={session.state}/></span> : <Image unoptimized loading="eager" key={pose} src={'/duri/'+pose+'.webp'} alt={name} width={138} height={145}/>}</div>
        <div className={styles.row}><h3>{current?.[1]}</h3><small>도장 {places.length}개</small></div>
        {session.state.growth && <GrowthGauge xp={xp}/>}
        <div className={styles.stamps}>
            {categoryKeys.map(c => {
                const amount = places.filter(p => p.category === c).length
                const [label,image] = STAMPS[c]
                return <Button variant="neutral" key={c} disabled={!amount} aria-pressed={!!amount && c === stamp}
                    onClick={() => setStamp(c === stamp ? undefined : c)}>
                    <Image unoptimized loading="eager" src={'/duri/'+image+'.webp'} alt="" width={65} height={65}/>{label} {amount}
                </Button>
            })}
        </div>
        <Button variant="dark" onClick={wardrobe} aria-label={name+' 돌보기'}>{name}</Button>
        <Button variant="neutral" onClick={() => onMap()}>전국 지도 보기</Button>
    </BottomSheet>
}
