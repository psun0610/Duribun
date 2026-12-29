import { Button } from '@/components/ui/Button'
import { useAnniversaryView } from './hooks/useAnniversaryView'
import { useEffect, useState } from 'react'
import type { Session } from './types/ui.types'
import { formatDay, dayInKorea, message } from './utils/journal.utils'
import { Heart, Pencil } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Companion } from './Companion'
import { SkeletonImage } from './SkeletonImage'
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
    replayMap?: {map:boolean;setMap:(value:boolean)=>void}
    finish: ()=>void
}

export function PairJourney({session,step,change,finish,replayMap}:Props) {
    const {state,busy} = session
    const [error,setError] = useState('')
    useEffect(() => { if(step!=='choose' && step!=='replay')window.scrollTo(0,0) },[step])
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
                <FirstGuide replayMap={replayMap} session={session} onFinish={complete}
                    onBack={step === 'guide' && !(state.growth?.pet?.configured ?? state.pair?.pet?.accepted) ? () => change('pet') : undefined}/>}
    </>
}

export function PairStatus({session,choose,close}:{session:Session;choose:()=>void;close:()=>void}) {
    const {pair,name,self,partner} = session.state
    useAnniversaryView(session, true)
    const [editing,setEditing] = useState(false)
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
    if (editing && pair) return <PairForm session={session} editing onContinue={()=>setEditing(false)}/>
    const {pet,startedOn} = pair ?? {}
    return <BottomSheet title="커플 정보" close={close}>
        <div className={styles.together}>
            <div className={styles.portraits}>
                {[self,partner].map((person,i)=><div key={i}>
                    <span aria-hidden>{person?.avatarUrl
                        ? <SkeletonImage unoptimized src={person.avatarUrl} width={68} height={68} alt=""/>
                        : Array.from(person?.displayName ?? '')[0]}</span>
                    <b>{person?.displayName}</b>
                </div>)}
                <Heart size={22} fill="currentColor" aria-hidden/>
            </div>
            {name && <h3>{name}</h3>}
            {startedOn && <>
                <strong>D+{togetherDays(startedOn,today)}</strong>
                <time dateTime={startedOn}>{formatDay(startedOn)}부터</time>
            </>}
        </div>
        {session.state.growth?.pet ? <Button variant="neutral" className={styles.ourPet} onClick={choose}>
            <span aria-hidden><Companion state={session.state}/></span>내가 키우는 두리<b>{session.state.growth.pet.name}</b>
            <Pencil size={16} aria-label="수정"/>
        </Button> : pet?.accepted ? <div className={styles.ourPet}>
            <span aria-hidden><Companion state={session.state}/></span>두리 이름<b>{pet.name}</b>
        </div> : pet && <Button variant="neutral" onClick={choose}>두리 고르기</Button>}
        {pair && <Button variant="neutral" onClick={()=>setEditing(true)}><Pencil size={16} aria-hidden/>커플 정보 수정</Button>}
    </BottomSheet>
}
