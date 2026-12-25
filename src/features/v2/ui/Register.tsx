import { useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'

import type { Category, Hit, Match, Result, Pin } from '../types'
import type { Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { VisitDate } from './VisitDate'
import { PinPicker } from './PinPicker'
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
    const [address, setAddress] = useState('')
    const [date, setDate] = useState<string|null>(dayInKorea)
    const [memo, setMemo] = useState('')
    const [pin, setPin] = useState<Pin|null>(null)
    const [region, setRegion] = useState('')
    const fullAddress = [region, address.trim()].filter(Boolean).join(' ')
    const [category, setCategory] = useState<Category>()
    const [matches, setMatches] = useState<Match[]>()
    const [error, setError] = useState('')
    const sequence = useRef(0)
    const { api, busy, save, check } = session
    const visiting = purpose === 'visited'
    const search = async () => {
        if (!query.trim() || loading) return
        const current = ++sequence.current
        setLoading(true)
        setResponse(undefined)
        const result = await api.search(query.trim()).catch(unavailable)
        if (current !== sequence.current) return
        setLoading(false)
        setResponse(check(result))
    }
    const choose = (item?: Hit) => {
        setName(query.trim().slice(0,80))
        setAddress(''); setPin(null); setRegion('')
        setCategory(undefined)
        setHit(item ?? null)
        setError('')
        setMatches(undefined)
    }
    const existing = (match: Match) => detail({id:match.id, visit:visiting && match.kind !== 'visited'})
    const submit = async () => {
        if (!name.trim() || !fullAddress || !category) return setError('이름, 주소, 분류를 확인해 주세요.')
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
            {(['candidate','visited'] as const).map(kind =>
                <button key={kind} onClick={() => setPurpose(kind)} aria-pressed={kind === purpose}>{copy[kind]}</button>)}
        </div>
        <form className={styles.row} onSubmit={event => { event.preventDefault(); void search() }}>
            <input type="search" aria-label="장소 이름" value={query} maxLength={200} placeholder="장소 이름이나 지역"
                onChange={event => {
                    sequence.current++
                    setQuery(event.target.value)
                    setResponse(undefined)
                    setLoading(false)
                }}/>
            <button disabled={!query.trim() || loading} aria-label="검색" className={styles.primary}><Search/></button>
        </form>
        {loading && <p role="status">장소를 찾고 있어요.</p>}
        {response?.ok === false && <p role="alert">{message(response)}</p>}
        {response?.ok && !response.hits?.length && <p>검색 결과가 없어요.</p>}
        {response && !response.hits?.length && <button onClick={search}>다시 검색하기</button>}
        {response?.hits?.map(item => {
            const match = response.matches?.find(row => row.providerId === item.providerId)
            return <button className={styles.result} key={item.providerId}
                onClick={() => match ? existing(match) : choose(item)}>
                <span><b>{item.name}</b><small>{item.roadAddress || item.address}</small>
                    {match && <strong>{match.kind === 'visited' ? '이미 다녀온 곳 · 기록 보기'
                        : match.kind === 'legacy' ? copy.legacy
                        : '이미 데이트 픽에 있어요' + (visiting ? ' · 오늘 ' + dayInKorea() : '')}</strong>}
                </span><ChevronRight/>
            </button>
        })}
        <button onClick={() => choose()} disabled={loading}>찾는 곳이 없어요 · 직접 입력하기</button>
    </Modal>
    return <Modal title={copy[purpose]} close={close} busy={busy || loading}>
        <form className={styles.stack} onSubmit={event => { event.preventDefault(); void submit() }}>
            {hit ? <article className={styles.box}><h2>{name}</h2><p>{hit.roadAddress || hit.address}</p></article> : null}
            <>
                <label>장소 이름<input required value={name} maxLength={80} disabled={loading || busy}
                    onChange={e => { setName(e.target.value); setMatches(undefined) }}/></label>
                <label>시·도<select value={region} onChange={e=>{setRegion(e.target.value);setMatches(undefined)}}>
                    <option value="">주소 직접 입력</option>
                    {['서울','부산','대구','인천','광주','대전','울산','세종','경기','강원','충북','충남','전북','전남','경북','경남','제주'].map(v=><option key={v}>{v}</option>)}
                </select></label>
                <label>{region?'시·군·구 또는 주소 (선택)':'지역 또는 주소'}<input required={!region} value={address} maxLength={146} disabled={loading || busy}
                    onChange={e => { setAddress(e.target.value); setMatches(undefined) }}/></label>
            </>
            <h3>어떤 곳인가요?</h3>
            <div className={styles.switches}>
                {categoryKeys.map(c => <button key={c} type="button"
                    aria-pressed={category === c} onClick={() => setCategory(c)}>{categories[c]}</button>)}
            </div>
            {visiting && <VisitDate value={date} change={setDate}/>}
            <label>메모 (선택)<input value={memo} maxLength={200} onChange={event=>setMemo(event.target.value)}/></label>
            <PinPicker value={pin} onChange={setPin} address={fullAddress}/>
            {matches && <article className={styles.box}>
                <h3>비슷한 장소가 있어요</h3>
                {matches.map(item => <button key={item.id} type="button" onClick={() => existing(item)}>
                    {item.name} · {item.address}</button>)}
            </article>}
            {error && <p role="alert">{error}</p>}
            <button className={styles.primary} disabled={busy || loading || !category || (visiting && date==='')}>
                {busy ? copy.busy : matches ? '별개 장소로 저장하기' : visiting ? '방문 저장하기' : copy.candidate}
            </button>
            <button type="button" disabled={busy || loading} onClick={() => setHit(undefined)}>검색으로 돌아가기</button>
        </form>
    </Modal>
}
