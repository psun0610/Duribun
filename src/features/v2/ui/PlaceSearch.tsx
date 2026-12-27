import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, Search } from 'lucide-react'

import { Spinner } from '@/components/ui/Spinner/Spinner'
import type { Hit, Match, Result } from '../types'
import type { Purpose, Session } from './types/ui.types'
import { copy, categories } from './const/journal.const'
import { message, unavailable } from './utils/journal.utils'
import { appendPlaces, suggestedCategory } from './utils/registration.utils'
import { Modal } from './Modal'
import { Skeleton } from './Skeleton'
import r from './Register.module.scss'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    purpose: Purpose
    steps: number
    setPurpose: (purpose: Purpose) => void
    choose: (item: Hit | null, query: string) => void
    existing: (match: Match) => void
    close: () => void
}

export const PlaceSearch = ({session: {api, check}, purpose, setPurpose, choose, existing, steps, close}: Props) => {
    const [query, setQuery] = useState('')
    const [result, setResult] = useState<Result>()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const list = useRef<HTMLDivElement>(null)
    const more = useRef<HTMLButtonElement>(null)
    const sequence = useRef(0)
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const fetching = useRef(false)

    // Pin the input to the visible viewport. Only the list loses height to the keyboard.
    useLayoutEffect(() => {
        const sheet = list.current?.closest('dialog')
        const viewport = window.visualViewport
        if (!sheet || !viewport) return
        const resize = () => {
            if (viewport.scale !== 1) return
            sheet.style.setProperty('--visible-height', viewport.height + 'px')
            sheet.style.setProperty('--visible-top', viewport.offsetTop + 'px')
        }
        resize()
        viewport.addEventListener('resize', resize)
        viewport.addEventListener('scroll', resize)
        return () => {
            viewport.removeEventListener('resize', resize)
            viewport.removeEventListener('scroll', resize)
        }
    }, [])

    useEffect(() => () => {
        clearTimeout(pending.current)
        sequence.current++
    }, [])

    const search = useCallback(async (text: string, previous?: Result) => {
        clearTimeout(pending.current)
        if (!text || fetching.current) return
        const current = ++sequence.current
        fetching.current = true
        setLoading(true)
        setError('')
        if (!previous) {
            setResult(undefined)
            list.current?.scrollTo(0, 0)
        }
        let page = previous?.nextPage ?? 1
        let data = previous
        // Filtered or repeated rows must not strand the user on an empty page.
        for (;;) {
            const response = await api.search(text, page).catch(unavailable)
            if (current !== sequence.current) return
            if (!check(response).ok) {
                setError(message(response))
                break
            }
            data = appendPlaces(data, response)
            setResult(data)
            if (!data.nextPage || data.nextPage <= page || (data.hits?.length ?? 0) > (previous?.hits?.length ?? 0)) break
            page = data.nextPage
        }
        fetching.current = false
        setLoading(false)
    }, [api, check])

    const term = query.trim()
    const waiting = loading || (term.length >= 2 && !result && !error)
    const appending = loading && !!result?.hits?.length
    useEffect(() => {
        const target = more.current
        if (!target || !result?.nextPage || loading || error || !window.IntersectionObserver) return
        const current = sequence.current
        const observer = new IntersectionObserver(entries => {
            if (current === sequence.current && entries.some(entry => entry.isIntersecting)) void search(term, result)
        }, {root:list.current, rootMargin:'0px 0px 80px'})
        observer.observe(target)
        return () => observer.disconnect()
    }, [loading, error, result, search, term])

    const preview = (text: string) => {
        clearTimeout(pending.current)
        sequence.current++
        fetching.current = false
        setQuery(text)
        setLoading(false)
        setResult(undefined)
        setError('')
        list.current?.scrollTo(0, 0)
        if (text.trim().length >= 2) pending.current = setTimeout(() => void search(text.trim()), 350)
    }

    return <Modal steps={steps} title="장소 찾기" close={close} className={r.searchSheet}>
        <div className={styles.switches}>
            {(['visited','candidate'] as const).map(kind =>
                <button key={kind} onClick={() => setPurpose(kind)} aria-pressed={kind === purpose}>{copy[kind]}</button>)}
        </div>
        <form className={styles.row} onSubmit={event => {event.preventDefault(); void search(term)}}>
            <input type="search" aria-label="장소 이름" value={query} maxLength={80} placeholder="장소 이름이나 지역"
                autoComplete="off" enterKeyHint="search" onChange={event => preview(event.target.value)}/>
            <button disabled={!term || loading} aria-label="검색" className={styles.primary}
                aria-busy={waiting && !appending}>
                {waiting && !appending ? <Spinner/> : <Search/>}
            </button>
        </form>
        <div className={r.results} ref={list} role="region" aria-label="장소 검색 결과" aria-busy={waiting}>
            {!!result?.hits?.length && <small className={r.source}>카카오맵 검색 결과</small>}
            {result?.hits?.map(item => {
                const hint = suggestedCategory(item)
                const match = result.matches?.find(row => row.providerId === item.providerId)
                return <button className={styles.result} key={item.providerId}
                    onClick={() => match ? existing(match) : choose(item, term)}>
                    <span>
                        <span className={r.resultTitle}>
                            <b>{item.name}</b>
                            {hint && <small>{categories[hint]}</small>}
                        </span>
                        <small>{item.roadAddress || item.address}</small>
                        {match && <strong>{match.kind === 'visited' ? '방문 기록 보기'
                            : match.kind === 'legacy' ? copy.legacy
                            : '이미 데이트 픽에 있어요'}</strong>}
                    </span><ChevronRight/>
                </button>
            })}
            {appending && <div className={r.pageLoader} role="progressbar" aria-label="다음 검색 결과"><Spinner/></div>}
            {waiting && <Skeleton variant="results" label={appending ? '다음 검색 결과' : '장소를 찾고 있어요.'}/>}
            {error && <p role="alert">{error}</p>}
            {result && !result.hits?.length && !loading && !error && <p role="status">검색 결과가 없어요.</p>}
            {!loading && (result?.nextPage || error) && <button ref={more} onClick={() => void search(term, result)}>
                {error ? '다시 검색하기' : '검색 결과 더 보기'}
            </button>}
            <button onClick={() => choose(null, '')}>장소 직접 등록하기</button>
        </div>
    </Modal>
}
