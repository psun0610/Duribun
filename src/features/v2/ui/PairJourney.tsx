import { useEffect, useState } from 'react'
import type { Session } from './types/ui.types'
import { dayInKorea, message } from './utils/journal.utils'
import { PairForm } from './guide/PairForm'
import { FirstGuide } from './guide/FirstGuide'
import { togetherDays } from './guide/utils/pair.utils'
import { PetChooser } from './pet/PetChooser'
import styles from './Journal.module.scss'

export type Journey = 'welcome' | 'pet' | 'guide' | 'choose' | 'replay' | undefined

interface Props {
    session: Session
    step: NonNullable<Journey>
    change: (step:Journey)=>void
    finish: ()=>void
}

export function PairJourney({session,step,change,finish}:Props) {
    const {state,busy} = session
    const [error,setError] = useState('')
    useEffect(() => { window.scrollTo(0,0) },[step])
    const complete = async (guide:'done'|'skipped') => {
        if (busy) return
        if (state.pair?.guide === 'done' || state.pair?.guide === guide) return finish()
        setError('')
        const result = await session.save('guide',{coupleId:state.coupleId,guide})
        if (result.ok) finish()
        else setError(message(result))
    }
    const skip = () => void complete('skipped')
    if (step === 'choose') return <PetChooser session={session} onContinue={finish} onBack={finish}/>
    return <>
        {error && <p className={styles.notice} role="alert">{error}</p>}
        {/* Broadcast can supersede the post-save read. Wait for the committed
            revision before exposing a proposal form, even after save resolves. */}
        {(step === 'welcome' || step === 'pet') && !state.pair?.ready ?
            <PairForm session={session} editing={false} onContinue={() => change('pet')} onSkip={skip}/> :
            (step === 'pet' || step === 'welcome') ?
                <PetChooser session={session} onContinue={() => change('guide')} onSkip={skip}/> :
                <FirstGuide session={session} onFinish={complete}
                    onBack={step === 'guide' && !state.pair?.pet?.accepted ? () => change('pet') : undefined}/>}
    </>
}

export function PairStatus({session,choose}:{session:Session;choose:()=>void}) {
    const {pair,name} = session.state
    const [today,setToday] = useState(() => dayInKorea())
    useEffect(() => {
        if (!pair?.startedOn) return
        const refresh = () => setToday(dayInKorea())
        const midnight = Date.parse(today+'T00:00:00+09:00') + 86400000
        const timer = setTimeout(refresh,Math.max(100, midnight-Date.now()+50))
        document.addEventListener('visibilitychange',refresh)
        return () => {
            clearTimeout(timer)
            document.removeEventListener('visibilitychange',refresh)
        }
    },[pair?.startedOn,today])
    if (!pair) return null
    const {pet,startedOn} = pair
    if (!startedOn && !pet) return null
    return <div className={styles.together}>
        <span>{name}</span>
        {startedOn && <strong>D+{togetherDays(startedOn,today)}</strong>}
        {pet?.accepted ? <span>{pet.name}</span> : pet &&
            <button onClick={choose}>{pet.mine ? '두리 제안 확인' : '받은 두리 제안'}</button>}
    </div>
}
