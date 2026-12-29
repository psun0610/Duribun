import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronRight, PenLine, Search } from 'lucide-react'

import { Spinner } from '@/components/ui/Spinner/Spinner'
import type { Hit, Match, Result } from '../types'
import type { Purpose, Session } from './types/ui.types'
import { copy, categories } from './const/journal.const'
import { message, unavailable } from './utils/journal.utils'
import { appendPlaces, suggestedCategory } from './utils/registration.utils'
import { Modal } from './Modal'
import { Companion } from './Companion'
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

export const PlaceSearch = ({session: {api, check, state}, purpose, setPurpose, choose, existing, steps, close}: Props) => {
    const [query, setQuery] = useState('')
    const [result, setResult] = useState<Result>()
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const list = useRef<HTMLDivElement>(null)
    const companion = useRef<HTMLDivElement>(null)
    const more = useRef<HTMLButtonElement>(null)
    const sequence = useRef(0)
    const pending = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const fetching = useRef(false)
    const autoSubmitUntil = useRef(0)

    // Pin the input to the visible viewport. Only the list loses height to the keyboard.
    useLayoutEffect(() => {
        const sheet = list.current?.closest('dialog')
        const viewport = window.visualViewport
        if (!sheet || !viewport) return
        const resize = () => {
            if (viewport.scale !== 1) return
            sheet.style.setProperty('--visible-height', viewport.height + 'px')
            sheet.style.setProperty('--visible-top', viewport.offsetTop + 'px')
            sheet.toggleAttribute('data-keyboard', window.innerHeight - viewport.height > 100)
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

    const search = useCallback(async (text: string, previous?: Result, automatic = false) => {
        clearTimeout(pending.current)
        if (!text || fetching.current) return
        // Consume only the immediate Enter/click following a successful preview.
        // Explicit refresh, pagination and retries must still reach the server.
        if (!automatic && !previous && performance.now() < autoSubmitUntil.current) {
            autoSubmitUntil.current = 0
            list.current?.scrollTo(0, 0)
            return
        }
        autoSubmitUntil.current = 0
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
            if (automatic && data.hits?.length) autoSubmitUntil.current = performance.now() + 1500
            setResult(data)
            if (!data.nextPage || data.nextPage <= page || (data.hits?.length ?? 0) > (previous?.hits?.length ?? 0)) break
            page = data.nextPage
        }
        fetching.current = false
        setLoading(false)
    }, [api, check])

    const term = query.trim()
    const idle = !term && !result && !error && !loading
    // Different ears, growth stages and ornaments leave different space above the drawing.
    useLayoutEffect(() => {
        const holder = companion.current
        const art = holder?.querySelector('svg')
        if (!idle || !holder || !art) return
        const align = () => {
            const view = art.viewBox.baseVal
            if (!art.clientHeight || !view.height) return
            const inset = (art.getBBox().y - view.y) * art.clientHeight / view.height
            holder.style.setProperty('--pet-inset', inset + 'px')
        }
        align()
        const observer = new ResizeObserver(align)
        observer.observe(art)
        return () => observer.disconnect()
    }, [idle, state.growth?.pet?.species, state.pair?.pet?.accepted, state.pair?.pet?.species, state.growth?.item, state.growth?.pose, state.growth?.xp])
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
        setQuery(text)
        if (text.trim() === term && !error) return
        autoSubmitUntil.current = 0
        clearTimeout(pending.current)
        sequence.current++
        fetching.current = false
        setLoading(false)
        setResult(undefined)
        setError('')
        list.current?.scrollTo(0, 0)
        if (text.trim().length >= 2) pending.current = setTimeout(() => void search(text.trim(), undefined, true), 350)
    }

    return <Modal steps={steps} title="장소 찾기" close={close} className={r.searchSheet}>
        <div className={styles.switches}>
            {(['visited','candidate'] as const).map(kind =>
                <Button variant="neutral" key={kind} onClick={() => setPurpose(kind)} aria-pressed={kind === purpose}>{copy[kind]}</Button>)}
        </div>
        <form className={styles.row} onSubmit={event => {event.preventDefault(); void search(term)}}>
            <Input type="search" aria-label="장소 이름" value={query} maxLength={80} placeholder="장소 이름이나 지역"
                autoComplete="off" enterKeyHint="search" onChange={event => preview(event.target.value)}/>
            <Button type="submit" variant="primary" disabled={!term || loading} aria-label="검색"
                aria-busy={waiting && !appending}>
                {waiting && !appending ? <Spinner/> : <Search/>}
            </Button>
        </form>
        <div className={r.results} ref={list} role="region" aria-label="장소 검색 결과" aria-busy={waiting}
            data-idle={idle || undefined}>
            {idle && <div className={r.greeting}>
                <p>
                    <svg aria-hidden="true" viewBox="0 0 160 72" preserveAspectRatio="none">
                        <path d="M30 6Q73 0 128 5C146 6 156 14 156 29Q156 53 130 55Q104 57 67 56
                            Q57 67 40 69Q49 62 49 55L30 54C13 53 5 44 5 30Q5 10 30 6Z"
                            fill="#fff9e9" stroke="#59392d" strokeWidth="1.8" strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"/>
                        <path d="M6 9L0 4M15 5L13 -3" fill="none" stroke="var(--primary)" strokeWidth="2.4"
                            strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
                    </svg>
                    {purpose === 'visited' ? '어디 다녀왔어?' : '어디 가고 싶어?'}
                </p>
                <div ref={companion} className={r.companion}><Companion state={state}/></div>
            </div>}
            {!!result?.hits?.length && <small className={r.source}>카카오맵 검색 결과</small>}
            {result?.hits?.map(item => {
                const hint = suggestedCategory(item)
                const match = result.matches?.find(row => row.providerId === item.providerId)
                return <Button variant="neutral" className={styles.result} key={item.providerId}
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
                </Button>
            })}
            {appending && <div className={r.pageLoader} role="progressbar" aria-label="다음 검색 결과"><Spinner/></div>}
            {waiting && <Skeleton variant="results" label={appending ? '다음 검색 결과' : '장소를 찾고 있어요.'}/>}
            {error && <p role="alert">{error}</p>}
            {result && !result.hits?.length && !loading && !error && <p role="status">검색 결과가 없어요.</p>}
            {!loading && (result?.nextPage || error) && <Button variant="neutral" ref={more} onClick={() => void search(term, result)}>
                {error ? '다시 검색하기' : '검색 결과 더 보기'}
            </Button>}
            <Button variant="neutral" onClick={() => choose(null, '')}>
                <PenLine size={17} aria-hidden/>장소 직접 등록하기
            </Button>
        </div>
    </Modal>
}
