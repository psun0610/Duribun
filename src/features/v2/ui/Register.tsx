import { useEffect, useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'

import type { Category, Hit, Match, Pin, Result } from '../types'
import type { Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { VisitDate } from './VisitDate'
import { LocationPreview } from './LocationPreview'
import { hasPin } from './utils/map.utils'
import { suggestedCategory } from './utils/registration.utils'
import { Skeleton } from './Skeleton'
import r from './Register.module.scss'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    initial: Purpose
    close: () => void
    detail: (target: Target) => void
    saved: (record: Saved) => void
}

const locationError = (result: Result) => {
    switch (result.error) {
        case 'ambiguous': return '여러 곳이 나와요. 정확한 도로명과 건물 번호를 입력해 주세요.'
        case 'invalid': return '시나 도 이름부터 건물 번호나 번지까지 입력해 주세요.'
        case 'not_found': return '주소를 찾지 못했어요. 도로명과 건물 번호 또는 지번을 확인해 주세요.'
        case 'unavailable': return '지금은 위치를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.'
        default: return message(result)
    }
}

export const Register = ({session, initial, close, detail, saved}:Props) => {
    const [purpose, setPurpose] = useState(initial)
    const [query, setQuery] = useState('')
    const [response, setResponse] = useState<Result>()
    const [loading, setLoading] = useState(false)
    const [selection, setSelection] = useState<{hit: Hit; query: string} | null>()
    const hit = selection?.hit
    const hint = hit && suggestedCategory(hit)
    const [name, setName] = useState('')
    const [date, setDate] = useState<string|null>(dayInKorea)
    const [memo, setMemo] = useState('')
    const [address, setAddress] = useState('')
    const [point, setPoint] = useState<Pin>()
    const [locating, setLocating] = useState(false)
    const [lookupError, setLookupError] = useState<Result>()
    const [manualCategory, setManualCategory] = useState<Category>()
    const category = manualCategory ?? hint
    const [matches, setMatches] = useState<Match[]>()
    const [error, setError] = useState('')
    const sequence = useRef(0)
    const { api, busy, save, check } = session
    const visiting = purpose === 'visited'
    const locked = busy || loading
    const displayAddress = hit ? hit.roadAddress || hit.address : address.trim()
    const location = hit && hasPin(hit) ? hit : point
    const validPlace = selection ? Boolean(selection.query) : Boolean(name.trim() && address.trim() && point)
    const validDate = !visiting || date === null || Boolean(date && date <= dayInKorea())
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const cancelLookup = () => {
        clearTimeout(pending.current)
        sequence.current++
    }
    useEffect(() => () => {
        clearTimeout(pending.current)
        sequence.current++
    },[])
    const search = async (text: string) => {
        cancelLookup()
        if (!text.trim()) return
        const current = sequence.current
        setLoading(true)
        const result = await api.search(text.trim()).catch(unavailable)
        if (current !== sequence.current) return
        setLoading(false)
        setResponse(check(result))
    }
    const preview = (text: string) => {
        cancelLookup()
        setQuery(text)
        setResponse(undefined)
        setLoading(false)
        setError('')
        if (text.trim().length >= 2) pending.current = setTimeout(() => void search(text),350)
    }
    const invalidate = () => {
        cancelLookup()
        setPoint(undefined)
        setLocating(false)
        setLookupError(undefined)
        setError('')
        setMatches(undefined)
    }
    const locate = async () => {
        invalidate()
        const current = sequence.current
        setLocating(true)
        const result = await api.locate({address:address.trim()}).catch(unavailable)
        if (current !== sequence.current) return
        setLocating(false)
        const found = check(result).location
        if (!result.ok) return setLookupError(result)
        if (!found || found.source !== 'address' || !hasPin(found)) {
            return setLookupError({ok:false,error:'not_found'})
        }
        setPoint({latitude:found.latitude, longitude:found.longitude})
    }
    const choose = (item?: Hit | null) => {
        invalidate()
        setLoading(false)
        setSelection(item ? {hit:item, query:query.trim()} : item)
        setQuery('')
        setResponse(undefined)
        setName('')
        setAddress('')
        setManualCategory(undefined)
    }
    const existing = (match: Match) => detail({id:match.id, visit:visiting && match.kind !== 'visited'})
    const submit = async () => {
        if (locked || locating || !validPlace || !category || !validDate) return
        setError('')
        if (!selection && !matches) {
            setLoading(true)
            const result = check(await api.run('match', {name:name.trim(), address:address.trim()}).catch(unavailable))
            setLoading(false)
            if (!result.ok) return setError(message(result))
            if (result.matches?.length) return setMatches(result.matches)
        }
        const result = await save('register', {
            ...(selection ? {
                query:selection.query, token:selection.hit.token,
                providerId:selection.hit.providerId, providerUrl:selection.hit.providerUrl,
                name:selection.hit.name, address:selection.hit.address,
                roadAddress:selection.hit.roadAddress, categoryHint:selection.hit.categoryHint,
            } : {name:name.trim(), address:address.trim(), resolved:true}),
            ...(manualCategory ? {category:manualCategory} : {autoCategory:true}),
            kind:purpose, memo:memo.trim(),
            ...(visiting ? {date} : {}),
        })
        if (result.id && ['existing_candidate','visited'].includes(result.error ?? '')) {
            detail({id:result.id, visit: visiting && result.error === 'existing_candidate'})
        } else if (result.ok && result.id) saved({id:result.id, kind:result.kind ?? purpose})
        else if (selection && ['not_found','ambiguous','invalid'].includes(result.error ?? '')) {
            setError('이 장소를 다시 확인할 수 없어요. 다시 찾기를 눌러 검색해 주세요.')
        } else if (result.error === 'not_found' || result.error === 'ambiguous') {
            invalidate()
            setLookupError(result)
        } else setError(message(result))
    }

    if (selection === undefined) return <Modal key="search" title="장소 찾기" close={close}>
        <div className={styles.switches}>
            {(['visited','candidate'] as const).map(kind =>
                <button key={kind} onClick={() => setPurpose(kind)} aria-pressed={kind === purpose}>{copy[kind]}</button>)}
        </div>
        <form className={styles.row} onSubmit={event => { event.preventDefault(); void search(query) }}>
            <input type="search" aria-label="장소 이름" value={query} maxLength={80} placeholder="장소 이름이나 지역"
                onChange={event => preview(event.target.value)}/>
            <button disabled={!query.trim() || loading} aria-label="검색" className={styles.primary}><Search/></button>
        </form>
        {error && <p role="alert">{error}</p>}
        {loading && !response?.hits?.length && <Skeleton variant="results" label="장소를 찾고 있어요."/>}
        {response?.ok === false && <p role="alert">{message(response)}</p>}
        {response?.ok && !response.hits?.length && <p>검색 결과가 없어요.</p>}
        {response && !response.hits?.length && <button disabled={loading} onClick={()=>void search(query)}>다시 검색하기</button>}
        {!!response?.hits?.length && <small className={r.source}>카카오맵 검색 결과</small>}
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
        <button onClick={() => choose(null)}>장소 직접 등록하기</button>
    </Modal>
    return <Modal key={hit ? 'selected' : 'direct'} title={copy[purpose]} close={close} busy={locked}>
        <form onSubmit={event => { event.preventDefault(); void submit() }}>
            <fieldset className={`${styles.stack} ${r.fields}`} disabled={locked}>
                {hit ? <div className={r.picked}>
                    <div><h3>{hit.name}</h3>
                        <small>{displayAddress}</small>
                    </div>
                    <button type="button" onClick={() => choose()}>다시 찾기</button>
                </div> : <>
                    <label>장소 이름<input required value={name} maxLength={80}
                        onChange={event => {invalidate(); setName(event.target.value)}}/></label>
                    <div className={r.group}>
                        <label>도로명 또는 지번 주소<input required value={address} maxLength={150}
                            placeholder="예) 대구 중구 국채보상로140길 28"
                            onChange={event => {invalidate(); setAddress(event.target.value)}}/></label>
                        {!location && <button type="button" onClick={() => void locate()}
                            disabled={locating || !name.trim() || !address.trim()}>
                            {lookupError ? '주소 다시 확인' : '주소 확인'}
                        </button>}
                    </div>
                </>}
                {locating && !location && <Skeleton variant="location" label="위치를 확인하고 있어요."/>}
                {lookupError && <p role="alert">{locationError(lookupError)}</p>}
                {!hit && <span role="status" className={styles.sr}>
                    {location && displayAddress + ' 위치 확인 완료'}
                </span>}
                {location && <LocationPreview location={location} address={displayAddress}/>}
                {hit && !location && <p role="status">지금은 이 장소의 위치를 표시할 수 없어요.</p>}
                <div className={r.group}>
                    <h3>후기 종류</h3>
                    <div className={styles.switches} role="group" aria-label="후기 종류">
                        {categoryKeys.map(c => <button key={c} type="button"
                            aria-pressed={category === c}
                            onClick={() => setManualCategory(c === hint ? undefined : c)}>{categories[c]}</button>)}
                    </div>
                </div>
                {visiting && <VisitDate value={date} change={setDate}/>}
                <label>메모 (선택)<input value={memo} maxLength={200} onChange={event=>setMemo(event.target.value)}/></label>
                {matches && <article className={styles.box}>
                    <h3>비슷한 장소가 있어요</h3>
                    {matches.map(item => <button key={item.id} type="button" onClick={() => existing(item)}>
                        {item.name}&ensp;{item.address}</button>)}
                </article>}
                {error && <p role="alert">{error}</p>}
                <button className={styles.primary} disabled={locked || !validPlace || !category || !validDate}>
                    {locked ? <Skeleton variant="action" label={busy ? copy.busy : '비슷한 장소 확인 중'}/> : matches ? '별개 장소로 저장하기' : visiting ? '방문 저장하기' : copy.candidate}
                </button>
                {!selection && <button type="button" onClick={() => choose()}>검색으로 돌아가기</button>}
            </fieldset>
        </form>
    </Modal>
}
