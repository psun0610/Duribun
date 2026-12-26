'use client'

import { useRef, useState } from 'react'
import { Check, ChevronLeft, Heart } from 'lucide-react'
import type { PairState } from '../../types'
import { GuideHeader } from '../guide/GuideHeader'
import type { Session } from '../types/ui.types'
import { animals, type Ornament } from './const/pet.const'
import { PetArt, type Species } from './PetArt'
import { PetPreview } from './PetPreview'
import styles from './PetChooser.module.scss'

interface Props {
    session: Session
    onContinue: () => void
    onBack?: () => void
    onSkip?: () => void
}

export const PetChooser = (props: Props) => {
    const {coupleId,pair} = props.session.state
    if (!coupleId || !pair) return null
    // 새 제안이 도착하면 이전 제안을 수락하거나 덮어쓰지 않도록 화면도 함께 바꾼다.
    const proposal = pair.pet ? pair.revision : 'draft'
    return <Chooser key={coupleId+':'+proposal} {...props} coupleId={coupleId} pair={pair}/>
}

const Chooser = ({session,onContinue,onBack,onSkip,coupleId,pair}: Props & {coupleId:string;pair:PairState}) => {
    const {pet,revision} = pair
    const [editing,setEditing] = useState(!pet)
    const [kind,setKind] = useState<Species>(pet?.species ?? 'hamster')
    const [name,setName] = useState(pet?.name ?? '두리')
    const [item,setItem] = useState<Ornament>('none')
    const [preview,setPreview] = useState<'growth'|'dress'>()
    const [error,setError] = useState('')
    const [saving,setSaving] = useState(false)
    const active = useRef(false)
    const busy = saving || session.busy
    const accepted = !!pet?.accepted
    const incoming = !!pet && !accepted && !pet.mine
    const guide = pair.guide === 'new'
    const partner = session.state.partner?.displayName || '상대'
    const species = !editing && pet ? pet.species : kind
    const title = editing ? '함께 키울 두리를 골라요' : accepted ? '반가워, '+pet?.name+'!'
        : partner+(incoming ? '님의 제안이 왔어요' : '님의 답을 기다려요')
    const note = editing ? '둘이 함께 정한 뒤에는 종류를 바꿀 수 없어요.'
        : accepted ? '둘이 다녀온 곳을 기록할수록 두리가 자라요.'
        : incoming ? '수락하면 두리 종류는 바꿀 수 없어요.' : '기다리는 동안에도 지도를 시작할 수 있어요.'
    const primary = editing ? partner+'님에게 제안하기' : incoming ? '함께 키우기'
        : !guide ? '홈으로' : accepted ? '다음' : '가이드 계속 보기'
    const invalid = !name.trim() || Array.from(name.trim()).length > 10
    const toggle = () => {
        setEditing(!editing)
        setItem('none')
        setError('')
    }
    const submit = async () => {
        if (active.current || busy) return
        if (!editing && !incoming) return onContinue()
        if (editing && invalid) return setError('이름을 1~10자로 입력해 주세요.')
        active.current = true
        setSaving(true)
        setError('')
        const retry = '저장하지 못했어요. 다시 시도해 주세요.'
        try {
            const result = editing
                ? await session.save('proposePet',{coupleId,revision,species,name:name.trim()})
                : await session.save('acceptPet',{coupleId,revision})
            if (!result.ok) setError(result.error === 'conflict' ? '제안이 바뀌었어요. 다시 확인해 주세요.'
                : result.error === 'invalid' ? '이름을 1~10자로 입력해 주세요.' : retry)
        } catch {
            setError(retry)
        } finally {
            active.current = false
            setSaving(false)
        }
    }

    return <div className={styles.screen}>
        {guide ? <GuideHeader step={2} back={onBack} skip={onSkip} busy={busy}/> :
            onBack && <button className={styles.back} disabled={busy} type="button" onClick={onBack}>
                <ChevronLeft size={20}/>이전
            </button>}
        <h1 aria-live="polite">{title}</h1>
        <p>{note}</p>
        <div className={styles.garden}>
            <div role="img" aria-label={animals[species].label}>
                <PetArt key={species} species={species} item={item} count={0} jump/>
            </div>
            <span aria-hidden="true"><Heart/><Heart/></span>
            <button type="button" onClick={()=>setPreview('growth')}>성장 미리보기</button>
        </div>
        {editing && <div role="group" aria-label="두리 선택" className={styles.picker}>
            {(Object.keys(animals) as Species[]).map(id =>
                <button type="button" disabled={busy} key={id} aria-pressed={species===id} onClick={()=>setKind(id)}>
                    <span><PetArt species={id} count={0} motion={false}/>
                        {species===id && <Check strokeWidth={3.5} aria-hidden="true"/>}
                    </span>
                    {animals[id].label}
                </button>)}
        </div>}
        <form onSubmit={event=>{event.preventDefault();void submit()}}>
            <div className={styles.naming}>
                {editing ? <label htmlFor="petName">두리 이름</label> :
                    <strong>{pet?.name} <small>{animals[species].label}</small></strong>}
                {!guide && <button type="button" onClick={()=>setPreview('dress')}>꾸며보기</button>}
            </div>
            {editing && <input id="petName" autoComplete="off" value={name} disabled={busy} maxLength={20}
                placeholder="이름을 지어 주세요" aria-describedby="petWarning" aria-invalid={!!error && invalid}
                onChange={event=>{setName(event.target.value);setError('')}}/>}
            <div role="alert" id="petWarning">{error}</div>
            <button type="submit" className={styles.primary} disabled={busy}>{saving ? '저장 중…' : primary}</button>
            {(editing || !accepted) && <button type="button" className={styles.secondary}
                disabled={busy} onClick={pet ? toggle : onContinue}>
                {!pet ? '나중에 정하기' : editing ? '제안으로 돌아가기' : '다른 두리 제안하기'}
            </button>}
        </form>
        {preview && <PetPreview mode={preview} species={species} item={item} change={setItem} close={()=>setPreview(undefined)}/>}
    </div>
}
