import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ChevronRight, Search } from 'lucide-react'

import type { Category, Hit, LocationMatch, Match, Result } from '../types'
import type { Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { VisitDate } from './VisitDate'
import { LocationPreview } from './LocationPreview'
import { hasPin } from './utils/map.utils'
import { suggestedCategory } from './utils/registration.utils'
import r from './Register.module.scss'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    initial: Purpose
    close: () => void
    detail: (target: Target) => void
    saved: (record: Saved) => void
}

type Store = LocationMatch & { source: 'store'; name: string }
const storesIn = (result?: Result) => result?.suggestions?.filter((place): place is Store =>
    place.source === 'store' && !!place.name?.trim() && !!place.address.trim() && hasPin(place)
) ?? []

const StoreList = ({stores, title, select}: {
    stores: Store[]
    title: string
    select: (store: Store) => void
}) => <section className={r.stores} aria-label={title}>
    <div className={r.heading}><h3>{title}</h3><small>소상공인시장진흥공단 상가정보</small></div>
    {stores.map(store => <button type="button" className={styles.result}
        key={JSON.stringify([store.name, store.address, store.latitude, store.longitude, store.category])}
        onClick={() => select(store)}>
        <span><b>{store.name}</b><small>{store.address}</small>
            {store.category && <span className={r.suggestion}>{categories[store.category]}</span>}
        </span><ChevronRight aria-hidden/>
    </button>)}
</section>

const locationError = (result: Result, selected: boolean) => {
    switch (result.error) {
        case 'ambiguous': return selected ? '같은 이름의 장소가 여러 곳이에요. 정확한 주소로 직접 등록해 주세요.'
            : '여러 곳이 나와요. 정확한 도로명과 건물 번호를 입력해 주세요.'
        case 'invalid': return selected ? '검색 결과를 다시 선택해 주세요.'
            : '시나 도 이름부터 건물 번호나 번지까지 입력해 주세요.'
        case 'not_found': return selected ? '공공데이터에서 일치하는 장소를 찾지 못했어요. 정확한 주소로 직접 등록해 주세요.'
            : '주소를 찾지 못했어요. 도로명과 건물 번호 또는 지번을 확인해 주세요.'
        case 'unavailable': return '지금은 위치를 확인할 수 없어요. 잠시 후 다시 시도해 주세요.'
        default: return message(result)
    }
}

export const Register = ({session, initial, close, detail, saved}:Props) => {
    const [purpose, setPurpose] = useState(initial)
    const [query, setQuery] = useState('')
    const [response, setResponse] = useState<Result>()
    const [loading, setLoading] = useState(false)
    const [selection, setSelection] = useState<Hit | Store | null>()
    const hit = selection && !('source' in selection) ? selection : undefined
    const [name, setName] = useState('')
    const [date, setDate] = useState<string|null>(dayInKorea)
    const [memo, setMemo] = useState('')
    const [address, setAddress] = useState('')
    const [location, setLocation] = useState<LocationMatch>()
    const [locating, setLocating] = useState(false)
    const [lookupError, setLookupError] = useState<Result>()
    const [chosenCategory, setCategory] = useState<Category>()
    const category = chosenCategory ?? location?.category
    const [matches, setMatches] = useState<Match[]>()
    const [error, setError] = useState('')
    const sequence = useRef(0)
    const { api, busy, save, check } = session
    const visiting = purpose === 'visited'
    const locked = busy || loading
    const title = selection ? location?.name : name.trim()
    const stores = storesIn(response)
    const alternatives = selection ? storesIn(lookupError) : []
    const hasResults = !!(stores.length || response?.hits?.length)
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
        setLocation(undefined)
        setLocating(false)
        setLookupError(undefined)
        setError('')
        setMatches(undefined)
    }
    const locate = async (item: Hit | null) => {
        invalidate()
        const current = sequence.current
        setLocating(true)
        const result = await api.locate(item ?? {address:address.trim(), name:name.trim()}).catch(unavailable)
        if (current !== sequence.current) return
        setLocating(false)
        const found = check(result).location
        if (!result.ok) return setLookupError(result)
        if (!found?.address.trim() || !hasPin(found) || (item
            ? found.source !== 'store' || !found.name?.trim()
            : found.source !== 'address')) {
            return setLookupError({ok:false,error:'not_found',suggestions:result.suggestions})
        }
        setLocation(found)
        if (!item) setAddress(found.address)
    }
    const choose = (item?: Hit | Store | null) => {
        setLoading(false)
        setQuery('')
        setResponse(undefined)
        setSelection(item)
        setName('')
        setAddress('')
        setCategory(undefined)
        if (item && !('source' in item)) void locate(item)
        else {
            invalidate()
            if (item) setLocation(item)
        }
    }
    const existing = (match: Match) => detail({id:match.id, visit:visiting && match.kind !== 'visited'})
    const submit = async () => {
        if (locked || locating || !location || !title || !category || !validDate) return
        const {latitude,longitude,address:fullAddress} = location
        setError('')
        if (!matches) {
            setLoading(true)
            const result = check(await api.run('match', {name:title, address:fullAddress}).catch(unavailable))
            setLoading(false)
            if (!result.ok) return setError(message(result))
            if (result.matches?.length) return setMatches(result.matches)
        }
        const result = await save('register', {
            ...(hit ? {...hit,userName:title,userAddress:fullAddress} : {name:title, address:fullAddress}),
            category, kind:purpose, memo:memo.trim(), pin:{latitude,longitude}, resolved:true,
            ...(visiting ? {date} : {}),
        })
        if (result.id && ['existing_candidate','visited'].includes(result.error ?? '')) {
            detail({id:result.id, visit: visiting && result.error === 'existing_candidate'})
        } else if (result.ok && result.id) saved({id:result.id, kind:result.kind ?? purpose})
        else if (result.error === 'not_found' || result.error === 'ambiguous') {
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
            <input type="search" aria-label="장소 이름" value={query} maxLength={200} placeholder="장소 이름이나 지역"
                onChange={event => preview(event.target.value)}/>
            <button disabled={!query.trim() || loading} aria-label="검색" className={styles.primary}><Search/></button>
        </form>
        {error && <p role="alert">{error}</p>}
        {loading && <p role="status">장소를 찾고 있어요.</p>}
        {!hasResults && response?.ok === false && <p role="alert">{message(response)}</p>}
        {!hasResults && response?.ok && <p>검색 결과가 없어요.</p>}
        {!hasResults && response && <button disabled={loading} onClick={()=>void search(query)}>다시 검색하기</button>}
        {stores.length > 0 && <StoreList stores={stores} title="바로 등록" select={choose}/>}
        {stores.length > 0 && !!response?.hits?.length && <h3>카카오 검색 결과</h3>}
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
    return <Modal key={hit ? 'selected' : selection ? 'store' : 'direct'} title={copy[purpose]} close={close} busy={locked}>
        <form onSubmit={event => { event.preventDefault(); void submit() }}>
            <fieldset className={`${styles.stack} ${r.fields}`} disabled={locked}>
                {selection ? <div className={r.picked}>
                    <div><h3>{location?.name ?? selection.name}</h3>
                        <small>{location?.address ?? (hit?.roadAddress || selection.address)}</small>
                    </div>
                    <button type="button" onClick={() => choose()}>다시 찾기</button>
                </div> : <>
                    <label>장소 이름<input required value={name} maxLength={80}
                        onChange={event => {invalidate(); setName(event.target.value)}}/></label>
                    <div className={r.group}>
                        <label>도로명 또는 지번 주소<input required value={address} maxLength={150}
                            placeholder="예) 대구 중구 국채보상로140길 28"
                            onChange={event => {invalidate(); setAddress(event.target.value)}}/></label>
                        {!location && <button type="button" onClick={() => void locate(null)}
                            disabled={locating || !name.trim() || !address.trim()}>
                            {lookupError ? '주소 다시 확인' : '주소 확인'}
                        </button>}
                    </div>
                </>}
                {locating && <p role="status">위치를 확인하고 있어요.</p>}
                {lookupError && <div className={r.group}>
                    {alternatives.length
                        ? <StoreList stores={alternatives} title="같은 주소의 등록 상호" select={choose}/>
                        : <p role="alert">{locationError(lookupError, !!selection)}</p>}
                    {selection && <>
                        {hit && lookupError.error === 'unavailable' &&
                            <button type="button" onClick={() => void locate(hit)}>다시 시도</button>}
                        <button type="button" onClick={() => choose(null)}>장소 직접 등록하기</button>
                    </>}
                </div>}
                {location && <div className={r.group}>
                    <div role="status" className={r.confirmed}>
                        <CheckCircle2 size={17} aria-hidden="true"/>위치 확인 완료
                        <span className={styles.sr}>{title} {location.address}</span>
                    </div>
                    <LocationPreview location={location}/>
                    <small className={r.source}>소상공인시장진흥공단 상가정보</small>
                </div>}
                {(!selection || location) && <>
                    <div className={r.group}>
                        <h3>어떤 곳인가요?</h3>
                        <div className={styles.switches}>
                            {categoryKeys.map(c => <button key={c} type="button"
                                aria-pressed={category === c} onClick={() => setCategory(c)}>{categories[c]}</button>)}
                        </div>
                    </div>
                    {visiting && <VisitDate value={date} change={setDate}/>}
                    <label>메모 (선택)<input value={memo} maxLength={200} onChange={event=>setMemo(event.target.value)}/></label>
                </>}
                {matches && <article className={styles.box}>
                    <h3>비슷한 장소가 있어요</h3>
                    {matches.map(item => <button key={item.id} type="button" onClick={() => existing(item)}>
                        {item.name}&ensp;{item.address}</button>)}
                </article>}
                {error && <p role="alert">{error}</p>}
                <button className={styles.primary} disabled={locked || !title || !location || !category || !validDate}>
                    {busy ? copy.busy : matches ? '별개 장소로 저장하기' : visiting ? '방문 저장하기' : copy.candidate}
                </button>
                {!selection && <button type="button" onClick={() => choose()}>검색으로 돌아가기</button>}
            </fieldset>
        </form>
    </Modal>
}
