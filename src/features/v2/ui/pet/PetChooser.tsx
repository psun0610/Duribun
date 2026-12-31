'use client'

import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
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
    compact?: boolean
    session: Session
    onContinue: () => void
    onBack?: () => void
    onSkip?: () => void
}

export const PetChooser = (props: Props) => {
    const {coupleId,pair} = props.session.state
    if (!coupleId || !pair) return null
    const growth=props.session.state.growth
    if (growth?.pet) return <OwnerChooser key={coupleId} {...props} growth={growth} pet={growth.pet}/>
    // 새 제안이 도착하면 이전 제안을 수락하거나 덮어쓰지 않도록 화면도 함께 바꾼다.
    const proposal = pair.pet ? pair.revision : 'draft'
    return <Chooser key={coupleId+':'+proposal} {...props} coupleId={coupleId} pair={pair}/>
}

const Chooser = ({session,onContinue,onBack,onSkip,coupleId,pair,compact}: Props & {coupleId:string;pair:PairState}) => {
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

    return <div className={styles.screen} data-compact={compact || undefined}>
        {guide ? <GuideHeader step={2} back={onBack} skip={onSkip} busy={busy}/> :
            onBack && <Button variant="neutral" className={styles.back} disabled={busy} type="button" onClick={onBack}>
                <ChevronLeft size={20}/>이전
            </Button>}
        <h1 aria-live="polite">{title}</h1>
        <p>{note}</p>
        <div className={styles.garden}>
            <div role="img" aria-label={animals[species].label}>
                <PetArt key={species} species={species} item={item} count={0} jump/>
            </div>
            <span aria-hidden="true"><Heart/><Heart/></span>
            <Button variant="neutral" type="button" onClick={()=>setPreview('growth')}>성장 미리보기</Button>
        </div>
        {editing && <div role="group" aria-label="두리 선택" className={styles.picker}>
            {(Object.keys(animals) as Species[]).map(id =>
                <Button variant="neutral" type="button" disabled={busy} key={id} aria-pressed={species===id} onClick={()=>setKind(id)}>
                    <span><PetArt species={id} count={0} motion={false}/>
                        {species===id && <Check strokeWidth={3.5} aria-hidden="true"/>}
                    </span>
                    {animals[id].label}
                </Button>)}
        </div>}
        <form onSubmit={event=>{event.preventDefault();void submit()}}>
            <div className={styles.naming}>
                {editing ? <label htmlFor="petName">두리 이름</label> :
                    <strong>{pet?.name} <small>{animals[species].label}</small></strong>}
                {!guide && <Button variant="neutral" type="button" onClick={()=>setPreview('dress')}>꾸며보기</Button>}
            </div>
            {editing && <Input id="petName" autoComplete="off" value={name} disabled={busy} maxLength={20}
                placeholder="이름을 지어 주세요" aria-describedby="petWarning" aria-invalid={!!error && invalid}
                onChange={event=>{setName(event.target.value);setError('')}}/>}
            <div role="alert" id="petWarning">{error}</div>
            <BottomCTA fixed={!compact}>
                <Button variant="primary" size="lg" type="submit" className={styles.primary} disabled={busy}>{primary}</Button>
                {(editing || !accepted) && <Button variant="neutral" type="button" className={styles.secondary}
                    disabled={busy} onClick={pet ? toggle : onContinue}>
                    {!pet ? '나중에 정하기' : editing ? '제안으로 돌아가기' : '다른 두리 제안하기'}
                </Button>}
            </BottomCTA>
        </form>
        {preview && <PetPreview mode={preview} species={species} item={item} change={setItem} close={()=>setPreview(undefined)}/>}
    </div>
}

function OwnerChooser({session,growth,pet,onContinue,onBack,onSkip,compact}:Props & {
    growth:import('../../types').Growth; pet:import('../../types').RaisedPet
}) {
    const [kind,setKind]=useState(pet.species)
    const [name,setName]=useState(pet.name)
    const [preview,setPreview]=useState(false)
    const [error,setError]=useState('')
    const [pending,setPending]=useState(false)
    const [version,setVersion]=useState(growth.outfitVersion)
    const sending=useRef(false)
    const busy=session.busy || pending
    const stale=version!==growth.outfitVersion
    const invalid=!name.trim() || [...name.trim()].length>10
    const save=async()=>{
        if (invalid || stale || busy || sending.current) return
        sending.current=true
        setPending(true)
        setError('')
        try {
            const result=await session.save('equip',{
                coupleId:session.state.coupleId,revision:growth.revision,outfitVersion:version,
                item:growth.item,pose:growth.pose,reaction:growth.reaction,pet:{species:kind,name:name.trim()},
            })
            if (result.ok) onContinue()
            else {
                if(result.error==='conflict')session.refresh()
                setError('두리를 저장하지 못했어요. 다시 확인해 주세요.')
            }
        } catch {setError('연결을 확인하고 다시 시도해 주세요.')}
        finally {sending.current=false;setPending(false)}
    }
    return <div className={styles.screen} data-compact={compact || undefined}>
        {onSkip ? <GuideHeader step={2} back={onBack} skip={onSkip} busy={busy}/> :
            onBack && <Button variant="neutral" className={styles.back} disabled={busy} type="button" onClick={onBack}>
                <ChevronLeft size={20}/>이전
            </Button>}
        {!compact && <>
            <h1>{pet.configured || !onSkip ? pet.name+'의 이름과 모습':'내가 키울 캐릭터를 골라요'}</h1>
            <p>{session.state.partner?.displayName}님을 닮은 두리를 골라 주세요.</p>
        </>}
        <div className={styles.garden}>
            <div role="img" aria-label={animals[kind].label}><PetArt key={kind} species={kind} item={growth.item} count={growth.xp} jump/></div>
            <span aria-hidden><Heart/><Heart/></span>
            <Button variant="neutral" type="button" onClick={()=>setPreview(true)}>성장 미리보기</Button>
        </div>
        <div role="group" aria-label="두리 선택" className={styles.picker}>
            {(Object.keys(animals) as Species[]).map(id=>
                <Button variant="neutral" type="button" disabled={busy} key={id} aria-pressed={kind===id} onClick={()=>setKind(id)}>
                    <span><PetArt species={id} count={0} motion={false}/>{kind===id && <Check strokeWidth={3.5} aria-hidden/>}</span>
                    {animals[id].label}
                </Button>)}
        </div>
        <form onSubmit={event=>{event.preventDefault();void save()}}>
            <div className={styles.naming}><label htmlFor="petName">두리 이름</label></div>
            <Input id="petName" autoComplete="off" value={name} disabled={busy} maxLength={20}
                aria-describedby="petWarning" aria-invalid={invalid} onChange={e=>setName(e.target.value)}/>
            <div role="alert" id="petWarning">{invalid?'이름을 1~10자로 입력해 주세요.':stale?'다른 화면에서 두리가 바뀌었어요.':error}</div>
            {stale && <Button variant="neutral" type="button" onClick={()=>{setVersion(growth.outfitVersion);setName(pet.name);setKind(pet.species);setError('')}}>최신 모습 불러오기</Button>}
            <BottomCTA fixed={!compact}>
                <Button variant="primary" size="lg" type="submit" className={styles.primary} disabled={busy||invalid||stale}>{compact || pet.configured?'저장하기':'함께 시작하기'}</Button>
                {onSkip && <Button variant="neutral" type="button" className={styles.secondary} disabled={busy} onClick={onContinue}>나중에 정하기</Button>}
            </BottomCTA>
        </form>
        {preview && <PetPreview mode="growth" species={kind} item={growth.item} change={()=>{}} close={()=>setPreview(false)}/>}
    </div>
}
