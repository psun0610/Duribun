import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useEffect, useRef, useState } from 'react'
import { PlaceSearch } from './PlaceSearch'

import type { Category, Hit, Match, Pin, Result } from '../types'
import type { Purpose, Saved, Session, Target } from './types/ui.types'
import { copy, categoryKeys, categories } from './const/journal.const'
import { dayInKorea, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { SaveProgress } from './SaveProgress'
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
    steps: number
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

export const Register = ({session, initial, steps, close, detail, saved}:Props) => {
    const [purpose, setPurpose] = useState(initial)
    const [submitting, setSubmitting] = useState(false)
    const inFlight = useRef(false)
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
    const locked = busy || submitting
    const displayAddress = hit ? hit.roadAddress || hit.address : address.trim()
    const location = hit && hasPin(hit) ? hit : point
    const validPlace = selection ? Boolean(selection.query) : Boolean(name.trim() && address.trim() && point)
    const validDate = !visiting || date === null || Boolean(date && date <= dayInKorea())
    useEffect(() => () => { sequence.current++ }, [])
    const invalidate = () => {
        sequence.current++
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
    const choose = (item?: Hit | null, query = '') => {
        invalidate()
        setSelection(item ? {hit:item, query:query.trim()} : item)
        setName('')
        setAddress('')
        setManualCategory(undefined)
    }
    const existing = (match: Match) => detail({id:match.id, visit:visiting && match.kind !== 'visited'})
    const savePlace = async () => {
        if (!selection && !matches) {
            const result = check(await api.run('match', {name:name.trim(), address:address.trim()}).catch(unavailable))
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
            setError('장소를 확인하지 못했어요. ‘다시 찾기’를 눌러 주세요.')
        } else if (result.error === 'not_found' || result.error === 'ambiguous') {
            invalidate()
            setLookupError(result)
        } else setError(message(result))
    }
    const submit = async () => {
        if (inFlight.current || locked || locating || !validPlace || !category || !validDate) return
        inFlight.current = true
        setSubmitting(true)
        setError('')
        try {
            await savePlace()
        } catch {
            setError(message(unavailable()))
        } finally {
            inFlight.current = false
            setSubmitting(false)
        }
    }

    if (selection === undefined) return <PlaceSearch session={session} purpose={purpose} setPurpose={setPurpose}
        choose={choose} existing={existing} steps={steps} close={close}/>
    return <Modal steps={steps+1} key={hit ? 'selected' : 'direct'} title={copy[purpose]} close={() => choose()} busy={locked}>
        <form onSubmit={event => { event.preventDefault(); void submit() }}>
            <fieldset className={`${styles.stack} ${r.fields}`} disabled={locked}>
                {hit ? <div className={r.picked}>
                    <div><h3>{hit.name}</h3>
                        <small>{displayAddress}</small>
                    </div>
                    <Button variant="neutral" type="button" onClick={() => choose()}>다시 찾기</Button>
                </div> : <>
                    <label>장소 이름<Input required value={name} maxLength={80}
                        onChange={event => {invalidate(); setName(event.target.value)}}/></label>
                    <div className={r.group}>
                        <label>도로명 또는 지번 주소<Input required value={address} maxLength={150}
                            placeholder="예) 대구 중구 국채보상로140길 28"
                            onChange={event => {invalidate(); setAddress(event.target.value)}}/></label>
                        {!location && <Button variant="neutral" type="button" onClick={() => void locate()}
                            disabled={locating || !name.trim() || !address.trim()}>
                            {lookupError ? '주소 다시 확인' : '주소 확인'}
                        </Button>}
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
                        {categoryKeys.map(c => <Button variant="neutral" key={c} type="button"
                            aria-pressed={category === c}
                            onClick={() => setManualCategory(c === hint ? undefined : c)}>{categories[c]}</Button>)}
                    </div>
                </div>
                {visiting && <VisitDate value={date} change={setDate}/>}
                <label>메모 (선택)<Input value={memo} maxLength={200} onChange={event=>setMemo(event.target.value)}/></label>
                {matches && <article className={styles.box}>
                    <h3>비슷한 장소가 있어요</h3>
                    {matches.map(item => <Button variant="neutral" key={item.id} type="button" onClick={() => existing(item)}>
                        {item.name}&ensp;{item.address}</Button>)}
                </article>}
                {error && <p role="alert">{error}</p>}
                <Button type="submit" variant="primary" disabled={locked || !validPlace || !category || !validDate}>
                    {matches ? '별개 장소로 저장하기' : visiting ? '방문 저장하기' : copy.candidate}
                </Button>
                {!selection && <Button variant="neutral" type="button" onClick={() => choose()}>검색으로 돌아가기</Button>}
            </fieldset>
        </form>
        {submitting && <SaveProgress/>}
    </Modal>
}
