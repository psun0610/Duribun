import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'

import type { Category, Hit, Match, Result, Pin } from '../types'
import type { Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { VisitDate } from './VisitDate'
import { PinPicker } from './PinPicker'
import { REGION_NAMES } from './const/map.const'
import { DISTRICTS } from './const/districts.const'
import { registrationArea, suggestedCategory, recordName } from './utils/registration.utils'
import r from './Register.module.scss'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    initial: Purpose
    close: () => void
    detail: (target: Target) => void
    saved: (record: Saved) => void
}

export const Register = ({session, initial, close, detail, saved}:Props) => {
    const [purpose, setPurpose] = useState(initial)
    const [query, setQuery] = useState('')
    const [response, setResponse] = useState<Result>()
    const [loading, setLoading] = useState(false)
    const [hit, setHit] = useState<Hit | null>()
    const [name, setName] = useState('')
    const [date, setDate] = useState<string|null>(dayInKorea)
    const [memo, setMemo] = useState('')
    const [pin, setPin] = useState<Pin|null>(null)
    const [region, setRegion] = useState('')
    const [district,setDistrict] = useState('')
    const fullAddress = hit ? registrationArea(hit) : [region,district].filter(Boolean).join(' ')
    const [category, setCategory] = useState<Category>()
    const [matches, setMatches] = useState<Match[]>()
    const [error, setError] = useState('')
    const sequence = useRef(0)
    const { api, busy, save, check } = session
    const visiting = purpose === 'visited'
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const stopSearch = () => {
        clearTimeout(pending.current)
        sequence.current++
    }
    useEffect(() => () => {
        clearTimeout(pending.current)
        sequence.current++
    },[])
    const search = async (text: string) => {
        stopSearch()
        if (!text.trim()) return
        const current = sequence.current
        setLoading(true)
        const result = await api.search(text.trim()).catch(unavailable)
        if (current !== sequence.current) return
        setLoading(false)
        setResponse(check(result))
    }
    const preview = (text: string) => {
        stopSearch()
        setQuery(text)
        setResponse(undefined)
        setLoading(false)
        setError('')
        if (text.trim().length >= 2) pending.current = setTimeout(() => void search(text),350)
    }
    const choose = (item?: Hit) => {
        stopSearch()
        setLoading(false)
        if (item && !registrationArea(item)) {
            setError('지역을 확인할 수 없는 장소예요. 직접 등록해 주세요.')
            return
        }
        // Use the user's own query as an editable journal title, not the provider's business name.
        setName(item ? recordName(query,registrationArea(item)) : query.trim().slice(0,80))
        setDistrict(''); setPin(null); setRegion('')
        setCategory(item ? suggestedCategory(item) ?? undefined : undefined)
        setHit(item ?? null)
        setError('')
        setMatches(undefined)
    }
    const back = () => {
        setHit(undefined)
        setError('')
        if (!response && query.trim()) void search(query)
    }
    const existing = (match: Match) => detail({id:match.id, visit:visiting && match.kind !== 'visited'})
    const submit = async () => {
        if (!name.trim() || !fullAddress || !category) return setError('이름과 지역, 분류를 확인해 주세요.')
        setError('')
        if (!matches) {
            setLoading(true)
            const result = check(await api.run('match', {name:name.trim(), address:fullAddress}).catch(unavailable))
            setLoading(false)
            if (!result.ok) return setError(message(result))
            if (result.matches?.length) return setMatches(result.matches)
        }
        const result = await save('register', {
            ...(hit ? {...hit,userName:name.trim(),userAddress:fullAddress} : {name:name.trim(), address:fullAddress}),
            category, kind:purpose, memo:memo.trim(), pin,
            ...(visiting ? {date} : {}),
        })
        if (result.id && ['existing_candidate','visited'].includes(result.error ?? '')) {
            detail({id:result.id, visit: visiting && result.error === 'existing_candidate'})
        } else if (result.ok && result.id) saved({id:result.id, kind:result.kind ?? purpose})
        else setError(message(result))
    }

    if (hit === undefined) return <Modal title="장소 찾기" close={close}>
        <div className={styles.switches}>
            {(['visited','candidate'] as const).map(kind =>
                <button key={kind} onClick={() => setPurpose(kind)} aria-pressed={kind === purpose}>{copy[kind]}</button>)}
        </div>
        <form className={styles.row} onSubmit={event => { event.preventDefault(); void search(query) }}>
            <input type="search" aria-label="장소 이름" value={query} maxLength={200} placeholder="장소 이름이나 지역"
                onChange={event => preview(event.target.value)}/>
            <button disabled={!query.trim() || loading} aria-label="검색" className={styles.primary}><Search/></button>
        </form>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">장소를 찾고 있어요.</p>}
        {response?.ok === false && <p role="alert">{message(response)}</p>}
        {response?.ok && !response.hits?.length && <p>검색 결과가 없어요.</p>}
        {response && !response.hits?.length && <button disabled={loading} onClick={()=>void search(query)}>다시 검색하기</button>}
        {response?.hits?.map(item => {
            const hint = suggestedCategory(item)
            const match = response.matches?.find(row => row.providerId === item.providerId)
            return <button className={styles.result} key={item.providerId}
                onClick={() => match ? existing(match) : choose(item)}>
                <span><b>{item.name}</b><small>{item.roadAddress || item.address}</small>
                    {hint && <span className={r.suggestion}>{categories[hint]}</span>}
                    {match && <strong>{match.kind === 'visited' ? '방문 기록 보기'
                        : match.kind === 'legacy' ? copy.legacy
                        : '이미 데이트 픽에 있어요'}</strong>}
                </span><ChevronRight/>
            </button>
        })}
        <button onClick={() => choose()}>장소 직접 등록하기</button>
    </Modal>
    return <Modal title={copy[purpose]} close={close} busy={busy || loading}>
        <form className={styles.stack} onSubmit={event => { event.preventDefault(); void submit() }}>
            {hit && <div className={r.picked}>
                <div><h3>{hit.name}</h3><small>{hit.roadAddress || hit.address}</small></div>
                <button type="button" disabled={busy || loading} onClick={back}>다시 찾기</button>
            </div>}
            <label>{hit?'기록 이름':'장소 이름'}<input required value={name} maxLength={80} placeholder={hit?'예) 첫 데이트 식당':undefined} disabled={loading || busy}
                onChange={e => {setName(e.target.value);setMatches(undefined)}}/></label>
            {!hit && <div className={r.location}>
                <label>지역<select aria-label="지역" required value={region} disabled={busy || loading} onChange={event => {
                    setRegion(event.target.value);setDistrict('');setPin(null);setMatches(undefined)
                }}>
                    <option value="">선택</option>
                    {REGION_NAMES.map(value => <option key={value}>{value}</option>)}
                </select></label>
                <label>시군구 (선택)<select aria-label="시군구 (선택)" value={district} disabled={busy || loading || !DISTRICTS[region]?.length}
                    onChange={event => {setDistrict(event.target.value);setPin(null);setMatches(undefined)}}>
                    <option value="">{region && !DISTRICTS[region].length ? '해당 없음' : '선택'}</option>
                    {DISTRICTS[region]?.map(value => <option key={value}>{value}</option>)}
                </select></label>
            </div>}
            <h3>어떤 곳인가요?</h3>
            <div className={styles.switches}>
                {categoryKeys.map(c => <button key={c} type="button"
                    aria-pressed={category === c} onClick={() => setCategory(c)}>{categories[c]}</button>)}
            </div>
            {visiting && <VisitDate value={date} change={setDate}/>}
            <label>메모 (선택)<input value={memo} maxLength={200} onChange={event=>setMemo(event.target.value)}/></label>
            <PinPicker key={fullAddress} value={pin} onChange={setPin} address={fullAddress}/>
            {matches && <article className={styles.box}>
                <h3>비슷한 장소가 있어요</h3>
                {matches.map(item => <button key={item.id} type="button" onClick={() => existing(item)}>
                    {item.name}&ensp;{item.address}</button>)}
            </article>}
            {error && <p role="alert">{error}</p>}
            <button className={styles.primary} disabled={busy || loading || !name.trim() || !fullAddress || !category ||
                (visiting && date!==null && (!date || date>dayInKorea()))}>
                {busy ? copy.busy : matches ? '별개 장소로 저장하기' : visiting ? '방문 저장하기' : copy.candidate}
            </button>
            {!hit && <button type="button" disabled={busy || loading} onClick={back}>검색으로 돌아가기</button>}
        </form>
    </Modal>
}
