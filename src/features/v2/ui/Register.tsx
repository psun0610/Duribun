import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown, MapPin, Pencil } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Checkbox, Input } from '@/components/ui/Field'
import type { Hit, Match, Pin, Result } from '../types'
import type { PendingPhoto, Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { hasPin, province } from './utils/map.utils'
import { displayedCategory, keyword, manualAddress, placeInput } from './utils/registrationSteps'
import type { ManualCategory, PlaceChoice, PlaceEntry } from './utils/registrationSteps'
import { attachPin, directPin } from './utils/registrationPin'
import { saveVisitPhotos, type VisitUpload } from './utils/revisitPhotos'
import { useRegistrationSearch } from './hooks/useRegistrationSearch'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { SaveProgress } from './SaveProgress'
import { PinEditor } from './PinPicker'
import { PlaceSearch, RegistrationEntry } from './PlaceSearch'
import { dayLabel } from './days/utils/day.utils'
import { VisitDate, VisitTime } from './VisitDate'
import { LocationPreview } from './LocationPreview'
import { Photos } from './Photos'
import r from './Register.module.scss'

interface Props {
    session: Session
    initial: Purpose
    initialDate?: string
    steps: number
    close: () => void
    previous: () => void
    detail: (target: Target) => void
    saved: (record: Saved) => void
}

type Stage = 'entry' | 'search' | 'manual' | 'record'
const locationError = (result: Result) => {
    switch (result.error) {
        case 'ambiguous': return '여러 곳이 나와요. 정확한 도로명과 건물 번호를 입력해 주세요.'
        case 'invalid': return '건물 번호나 번지까지 입력해 주세요.'
        case 'not_found': return '주소를 찾지 못했어요. 도로명과 건물 번호 또는 지번을 확인해 주세요.'
        default: return message(result)
    }
}

export const Register = ({session, initial, initialDate, steps, close, previous, detail, saved}:Props) => {
    const visiting = initial === 'visited'
    const [entry,setEntry] = useState<PlaceEntry>({region:'',name:''})
    const [stage,setStage] = useState<Stage>('entry')
    const [editing,setEditing] = useState(false)
    const [viaList,setViaList] = useState(false)
    const [choice,setChoice] = useState<PlaceChoice>()
    const [street,setStreet] = useState('')
    const [verified,setVerified] = useState(false)
    const [byPin,setByPin]=useState(true)
    const [point,setPoint] = useState<Pin>()
    const [locating,setLocating] = useState(false)
    const [showMap,setShowMap] = useState(false)
    const [manualCategory,setManualCategory] = useState<ManualCategory>()
    const [date,setDate] = useState<string|null>(()=>initialDate ?? dayInKorea())
    const [lastDate,setLastDate] = useState(date ?? '')
    const [time,setTime] = useState('')
    const [memo,setMemo] = useState('')
    const [extra,setExtra] = useState(false)
    const [photos,setPhotos] = useState<PendingPhoto[]>([])
    const [selectionError,setSelectionError]=useState('')
    const progress=useRef<VisitUpload>({ids:[]})
    const [preparing,setPreparing] = useState(false)
    const [pendingPin,setPendingPin] = useState<Pin>()
    const [receipt,setReceipt] = useState<Saved>()
    const [revisit,setRevisit] = useState<Match>()
    const [sameDay,setSameDay] = useState<string>()
    const [matches,setMatches] = useState<Match[]>()
    const [error,setError] = useState('')
    const [submitting,setSubmitting] = useState(false)
    const inFlight = useRef(false)
    const sequence = useRef(0)
    const heading = useRef<HTMLHeadingElement>(null)
    const lookup = useRegistrationSearch(session)
    const {api,check,save} = session
    const locked = session.busy || submitting || preparing
    const hit = choice && 'hit' in choice ? choice.hit : undefined
    const address = choice && 'address' in choice ? choice.address : hit?.roadAddress || hit?.address
    const location = hit && hasPin(hit) ? hit : point
    const category = displayedCategory(hit,manualCategory)
    const validDate = !visiting || date === null || Boolean(date && date <= dayInKorea())
    const step = stage==='entry' ? 1 : stage==='record' ? 3 : 2
    const viaManual = stage==='manual' || (stage==='record' && !hit)
    const depth = steps + step - 1 + Number(viaList && viaManual) + Number(editing)
    const fullAddress = manualAddress(entry.region,street)
    const mismatch = !!entry.region && province(fullAddress)!==entry.region
    const title = visiting ? '다녀온 곳 남기기' : copy.candidate

    useEffect(()=>()=>{sequence.current++},[])
    useLayoutEffect(()=>{
        const node=heading.current
        if (!node) return
        node.closest('dialog')?.scrollTo(0,0)
        node.focus({preventScroll:true})
    },[stage,editing,receipt])

    const go = (next:Stage) => {
        sequence.current++
        setLocating(false)
        setEditing(false)
        setError('')
        setMatches(undefined)
        setRevisit(undefined)
        setSameDay(undefined)
        setShowMap(false)
        setStage(next)
    }
    const back = () => {
        if (locked) return
        if (receipt) return saved(receipt)
        if (editing) return setEditing(false)
        if (stage==='entry') return previous()
        if (stage==='record') {
            go(hit ? 'search' : 'manual')
            if (choice && 'hit' in choice && !lookup.result) void lookup.search(entry,choice.query)
            return
        }
        go(stage==='manual' && viaList ? 'search' : 'entry')
    }
    const start = (value:PlaceEntry,direct:boolean) => {
        const changed = keyword(value)!==keyword(entry)
        if (editing && !changed) return setEditing(false)
        if (changed) {
            lookup.clear()
            setStreet('')
            setVerified(false)
            setPoint(undefined)
            setChoice(undefined)
        }
        setEntry(value)
        setByPin(true)
        setViaList(!direct)
        go(direct ? 'manual' : 'search')
        if (!direct) void lookup.search(value)
    }
    const choose = (item:Hit,query:string,region:string) => {
        const identity={...entry,region}
        if (region!==entry.region) {
            setStreet('')
            setVerified(false)
            setEntry(identity)
        }
        setPoint(undefined)
        setChoice({hit:item,query,inputKey:keyword(identity)})
        go('record')
    }
    const openExisting = (id:string,visit:boolean) => detail({id,visit,
        ...(visit ? {visitDraft:{date,time:date?time:''}} : {})})
    const existing = (match: Match,query=lookup.query,region=entry.region) => {
        if (!visiting || match.kind!=='visited') return openExisting(match.id,visiting)
        const branch = match.providerId && lookup.result?.hits?.find(row=>row.providerId===match.providerId)
        if (branch) choose(branch,query,region)
        else setShowMap(false)
        setRevisit(match)
        setSameDay(undefined)
        setMatches(undefined)
    }
    const cancelLocation = () => {
        sequence.current++
        setLocating(false)
    }
    const reviseAddress = (value:string) => {
        cancelLocation()
        setStreet(value)
        setVerified(false)
        setPoint(undefined)
        setError('')
    }
    const locate = async () => {
        if (locating || locked || mismatch || fullAddress.length>150 || (street.trim() && !verified)) return
        const current = ++sequence.current
        setError('')
        if (street.trim() && !point) {
            setLocating(true)
            const result = await api.locate({address:fullAddress}).catch(unavailable)
            if (current !== sequence.current) return
            setLocating(false)
            const found = check(result).location
            if (!result.ok) return setError(locationError(result))
            if (!found || found.source!=='address' || !hasPin(found)) return setError('주소를 확인해 주세요.')
            setPoint({latitude:found.latitude,longitude:found.longitude})
        }
        setChoice({address:fullAddress,resolved:!!street.trim()})
        go('record')
    }
    const finish = async (record:Saved) => {
        if (photos.length) {
            setReceipt(record)
            const problem=await saveVisitPhotos(session,record.id,photos,progress.current)
            if(problem){
                const left=photos.length-progress.current.ids.length
                setError((left>0?'남은 사진 '+left+'장. ':'')+problem)
                return
            }
        }
        saved(record)
    }
    const complete = async (record:Saved,pin?:Pin) => {
        if (pin) {
            setReceipt(record)
            setPendingPin(pin)
            if (!await attachPin(session,record,pin).catch(()=>false)) {
                setError('위치를 저장하지 못했어요. 다시 시도하거나 기록에서 위치를 확인해 주세요.')
                return
            }
            setPendingPin(undefined)
        }
        await finish(record)
    }
    const submit = async () => {
        if (inFlight.current || locked || selectionError || !choice || !validDate || (!revisit && !manualCategory)) return
        if (receipt) {
            inFlight.current=true
            setSubmitting(true)
            try { await complete(receipt,pendingPin) }
            catch { setError(message(unavailable())) }
            finally { inFlight.current=false;setSubmitting(false) }
            return
        }
        const input = placeInput(entry,choice,manualCategory)
        const manualPin=!revisit && !hit && byPin
        const pin=manualPin ? directPin(choice,entry.region,point) : undefined
        if (manualPin && !pin) return setError('지도에서 위치를 지정해 주세요.')
        if (!input) return setError('지역과 장소명을 다시 확인해 주세요.')
        inFlight.current = true
        setSubmitting(true)
        setError('')
        try {
            if ('address' in choice && !matches && !revisit) {
                const result = check(await api.run('match', {
                    name:entry.name,...(choice.resolved ? {address:choice.address} : {}),
                }).catch(unavailable))
                if (!result.ok) return setError(message(result))
                if (result.matches?.length) return setMatches(result.matches)
            }
            const result = await save('register', revisit ? {
                kind:'visited',revisitId:revisit.id,version:revisit.version,
                date,memo:memo.trim(),...(date && time ? {visitTime:time} : {}),
            } : {
                ...input, kind:initial, memo:memo.trim(),
                ...(visiting ? {date,...(date && time ? {visitTime:time} : {})} : {}),
            })
            if (revisit && result.error==='conflict') {
                if (hit) lookup.clear()
                setError('방문 기록이 바뀌었어요. 변경을 눌러 장소를 다시 골라 주세요.')
            } else if (result.id && result.error==='same_day') {
                setSameDay(result.id)
            } else if (result.id && ['existing_candidate','visited'].includes(result.error ?? '')) {
                openExisting(result.id,visiting && result.error==='existing_candidate')
            } else if (result.ok && result.id) {
                await complete({id:result.id, kind:pin ? initial : result.kind ?? initial},pin)
            } else if (hit && ['not_found','ambiguous','invalid'].includes(result.error ?? '')) {
                lookup.clear()
                setError('지점을 확인하지 못했어요. 변경을 눌러 다시 골라 주세요.')
            } else if (!hit && ['not_found','ambiguous'].includes(result.error ?? '')) {
                setPoint(undefined)
                go('manual')
                setError(locationError(result))
            } else setError(message(result))
        } catch {
            setError(message(unavailable()))
        } finally {
            inFlight.current=false
            setSubmitting(false)
        }
    }
    const question = visiting ? '어디에 다녀왔나요?' : '어디에 가고 싶나요?'
    const brief = !editing && !receipt && stage==='record'
    const subtitle = receipt ? (visiting?'방문 기록을 저장했어요':'후보를 저장했어요') : editing ? '장소 수정' :
        stage==='entry' ? question : stage==='manual' ? (byPin?'지도에서 직접 추가':'직접 등록할게요') :
        stage==='search' ? (visiting?'다녀온 지점을 골라 주세요':'가고 싶은 지점을 골라 주세요') :
        visiting ? '방문 정보' : '후보 정보'

    return <BottomSheet placement="bottom" pagePath={`/app/journal/add/${initial}${visiting && initialDate ? '/'+initialDate : ''}`} preventRefresh={!!(entry.name || entry.region || step>1 || receipt || photos.length)} multiStep steps={depth} title={title} className={r.sheet} busy={locked}
        back={step>1 && !receipt && '뒤로'} onBack={back} close={()=>receipt ? saved(receipt) : close()}>
        <div className={r.progress} role="progressbar" aria-label="기록 단계" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
            <span style={{width:(step/3)*100+'%'}}/>
        </div>
        <h3 key={subtitle} className={r.question} data-brief={brief || undefined} ref={heading} tabIndex={-1}>{subtitle}</h3>
        {visiting && initialDate && date && !brief && !receipt && <time dateTime={date}>{dayLabel(date)}</time>}
        {receipt ? <div className={r.entry}>
            {!submitting && <>
                <p role="alert">{error}</p>
                <FixedBottomCTA>
                <Button variant="primary" size="lg" onClick={submit} disabled={locked}>{pendingPin?'위치 다시 저장':'사진 다시 저장'}</Button>
                <Button variant="ghost" onClick={back}>기록 보기</Button>
                </FixedBottomCTA>
            </>}
        </div> : editing || stage==='entry' ?
            <RegistrationEntry mapEntry initial={entry} submit={start} cancel={editing ? ()=>setEditing(false) : undefined}/> :
        stage==='search' ?
            <PlaceSearch mapEntry entry={entry} lookup={lookup} revise={()=>setEditing(true)} choose={choose} visiting={visiting}
                direct={()=>{setByPin(true);setPoint(undefined);go('manual')}} existing={existing}/> :
        stage==='manual' && byPin ?
            <div className={r.entry}>
                <Button className={r.query} variant="neutral" aria-label="수정" onClick={()=>setEditing(true)}>
                    <Pencil size={16}/><span>{keyword(entry)}</span><b>수정</b>
                </Button>
                <Button variant="ghost" onClick={()=>{setPoint(undefined);setByPin(false)}}>주소 직접 입력</Button>
                <PinEditor required address={entry.region} value={point ?? null} onChange={pin=>{
                    if(!pin || !hasPin(pin)) return
                    setPoint(pin)
                    setChoice({address:entry.region,resolved:false})
                    go('record')
                    setShowMap(true)
                }}/>
            </div> :
        stage==='manual' ?
            <form data-cta-form className={r.entry} onSubmit={event=>{event.preventDefault();void locate()}}>
                <Button className={r.query} variant="neutral" aria-label="수정" onClick={()=>{cancelLocation();setEditing(true)}}>
                    <Pencil size={16} aria-hidden/><span>{keyword(entry)}</span><b>수정</b>
                </Button>
                <Button variant="ghost" type="button" onClick={()=>{cancelLocation();setPoint(undefined);setByPin(true)}}>지도에서 직접 추가</Button>
                <div className={r.address}>
                    <label>주소 <small>선택</small>
                        <Input aria-label="주소" value={street} onChange={event=>reviseAddress(event.target.value)}
                            maxLength={150} placeholder="직접 알고 있는 주소" autoComplete="off"/>
                    </label>
                    {street.trim() && <label className={r.confirm}>
                        <Checkbox checked={verified} onChange={event=>{cancelLocation();setVerified(event.target.checked)}}/>
                        입력한 주소를 확인했어요
                    </label>}
                    {mismatch && <p role="alert">선택한 지역과 주소가 달라요. 지역이나 주소를 수정해 주세요.</p>}
                    {fullAddress.length>150 && <p role="alert">지역을 포함해 150자 이내로 입력해 주세요.</p>}
                    {error && <p role="alert">{error}</p>}
                </div>
                <FixedBottomCTA className={r.actions}><Button variant="primary" size="lg" type="submit" isLoading={locating}
                    disabled={locked || mismatch || fullAddress.length>150 || !!street.trim() && !verified}>
                    {visiting?'방문 정보 입력하기':'후보 정보 입력하기'}
                </Button></FixedBottomCTA>
            </form> :
            <form data-cta-form onSubmit={event=>{event.preventDefault();void submit()}}>
                <fieldset className={r.fields} disabled={locked}>
                    <div className={r.selected}>
                        {location && (!revisit || hit) && <Button variant="ghost" aria-label="지도 보기" aria-expanded={showMap}
                            className={r.pin} onClick={()=>setShowMap(!showMap)}><MapPin size={22} aria-hidden/></Button>}
                        <Button variant="ghost" className={r.placeText} aria-label="장소명 수정" onClick={()=>setEditing(true)}>
                            <b>{revisit?.name || entry.name} <Pencil size={13} aria-hidden/></b>
                            <small>{hit && hit.name!==(revisit?.name || entry.name) ? hit.name+' ' : ''}{!hit && revisit ? revisit.address : address}</small>
                        </Button>
                        <Button variant="ghost" onClick={back}>변경</Button>
                    </div>
                    {location && showMap && <LocationPreview location={location} live={!!hit} address={address ?? ''}/>}
                    {revisit ? <p>다시 방문한 날을 기록해요. <Button variant="ghost" onClick={()=>detail({id:revisit.id})}>이전 기록 보기</Button></p>
                    : <div className={r.group}>
                        <h4>장소 분류{!manualCategory && <small> {category==='pending' ? '선택해 주세요' : categories[category]+' 추천 · 직접 선택해 주세요'}</small>}</h4>
                        <SegmentedControl variant="neutral" className={r.choices} ariaLabel="장소 분류"
                            value={manualCategory ?? null} onChange={setManualCategory}
                            options={[...categoryKeys,'pending' as const].map(value=>({value,label:categories[value]}))}/>
                    </div>}
                    {visiting && <VisitDate value={date} restore={lastDate} change={value=>{
                        if (value) setLastDate(value)
                        setDate(value)
                        setSameDay(undefined)
                    }}/>}
                    <details className={r.extra} open={extra || !!selectionError} onToggle={event=>setExtra(event.currentTarget.open)}>
                        <summary>{visiting?'시간, 사진, 메모 추가':'메모 추가'}<ChevronDown size={17} aria-hidden/></summary>
                        <div className={r.entry}>
                            {visiting && <>
                                <VisitTime time={time} change={setTime} disabled={!date}/>
                                <Photos newVisit session={session} uploading={preparing} setUploading={setPreparing}
                                    review={{pending:photos,setPending:setPhotos,draft:{},apply:()=>{},selectionError,setSelectionError}}/>
                            </>}
                            <label>둘만의 메모<Input value={memo} maxLength={200} placeholder="그곳에서 우리, 뭐가 기억나나요?"
                                onChange={event=>setMemo(event.target.value)}/></label>
                        </div>
                    </details>
                    {sameDay && <section className={r.group}>
                        <p role="alert">{date?'이날 방문한 기록이 있어요.':'날짜를 모르는 방문 기록이 있어요.'}</p>
                        <Button variant="neutral" onClick={()=>detail({id:sameDay})}>기존 기록 보기</Button>
                    </section>}
                    {matches && <div className={r.group}>
                        <h4>비슷한 장소가 있어요</h4>
                        {matches.map(row=><Button variant="neutral" key={row.id} onClick={()=>existing(row)}>
                            {row.name}&ensp;{row.address}
                        </Button>)}
                    </div>}
                    {error && <p role="alert">{error}</p>}
                    <FixedBottomCTA className={r.actions}><Button type="submit" variant="primary" size="lg" disabled={locked || !!selectionError || !validDate || !!sameDay || (!revisit && !manualCategory)}>
                        {matches ? '별개 장소로 저장하기' : visiting ? '기록 저장' : copy.candidate}
                    </Button></FixedBottomCTA>
                </fieldset>
            </form>}
        {submitting && <SaveProgress/>}
    </BottomSheet>
}
