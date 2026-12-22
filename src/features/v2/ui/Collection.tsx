import { useState } from 'react'
import { Bookmark, Camera, LayoutGrid, List } from 'lucide-react'

import type { Category, Filter, Kind, Place } from '../types'
import type { Session, Sheet, Tab, Target } from './types/ui.types'
import { categories, categoryKeys, copy, interests } from './const/journal.const'
import { message } from './utils/journal.utils'
import { useQuery } from './hooks/useJournal'
import { PlaceCard } from './PlaceCard'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    wish: boolean
    legacy?: boolean
    open: (sheet: Sheet) => void
    show: (tab: Tab) => void
    detail: (target: Target) => void
}

interface Query {kind:Kind; filter:Filter; category?:Category; region?:string}
interface PageProps {
    session:Session
    query: Query
    list:boolean
    detail:Props['detail']
}

const Page = ({session, query, list, detail, items, hasMore, offset}:PageProps & {
    items:Place[]; hasMore?:boolean; offset:number
}) => {
    const [more, setMore] = useState(false)
    const firstUnknown = items.findIndex(place => !place.date && place.kind === 'visited')
    const group = (places:Place[]) => <div className={list ? styles.stack : styles.album}>
        {places.map(place => <PlaceCard key={place.id} session={session}
            place={place} list={list} detail={detail}/>)}
    </div>
    return <>
        {firstUnknown < 0 ? group(items) : <>
            {group(items.slice(0, firstUnknown))}
            {(offset === 0 || firstUnknown > 0) && <h2>날짜 미상</h2>}
            {group(items.slice(firstUnknown))}
        </>}
        {hasMore && items.length > 0 && (more
            ? <NextPage session={session} query={query} list={list} detail={detail} offset={offset + items.length}/>
            : <button onClick={() => setMore(true)}>더 보기</button>)}
    </>
}

const NextPage = ({offset, ...props}:PageProps & {offset:number}) => {
    const {result} = useQuery(props.session, 'list', {...props.query, offset})
    if (!result) return <p role="status">{copy.loading}</p>
    if (!result.ok) return <button onClick={props.session.refresh}>더 불러오지 못했어요 · 다시 시도</button>
    return <Page {...props} items={result.items ?? []} hasMore={result.hasMore} offset={offset}/>
}

export const Collection = ({session, wish, legacy, show, open, detail}:Props) => {
    const kind = legacy ? 'legacy' : wish ? 'candidate' : 'visited'
    const [query, setQuery] = useState<Query>({kind, filter:'all'})
    const {result, pending} = useQuery(session, 'list', {...query, offset:0})
    const key = 'duribun.photo-view.' + session.state.self?.id
    const [list, setList] = useState(() => {
        if (wish || legacy) return true
        try { return localStorage.getItem(key) === 'list' } catch { return false }
    })
    const view = (next:boolean) => {
        setList(next)
        try { localStorage.setItem(key, next ? 'list' : 'photo') } catch { /* private browser */ }
    }
    const filter = (value:Filter) => setQuery({...query, filter:value})
    const legacyCount = result?.counts?.legacy ?? 0
    const candidateCount = result?.counts?.candidate ?? 0
    const empty = result?.ok && !result.items?.length
    const filtered = query.filter !== 'all' || query.category || query.region
    return <div className={styles.stack} aria-busy={pending}>
        {wish && <>
            <div className={styles.switches}>
                {interests.map(([value, label]) => <button key={value}
                    aria-pressed={query.filter === value} onClick={() => filter(value)}>{label}</button>)}
            </div>
            <div className={styles.row}>
                <select aria-label="지역" value={query.region ?? ''}
                    onChange={e => setQuery({...query, region:e.target.value || undefined})}>
                    <option value="">전체 지역</option>
                    {[...new Set([...(result?.regions ?? []), query.region])].map(region =>
                        region && <option key={region}>{region}</option>)}
                </select>
                <select aria-label="분류" value={query.category ?? ''}
                    onChange={e => setQuery({...query, category:(e.target.value || undefined) as Category | undefined})}>
                    <option value="">모든 분류</option>
                    {categoryKeys.map(c => <option key={c} value={c}>{categories[c]}</option>)}
                </select>
            </div>
        </>}
        {!wish && !legacy && (!empty || filtered) && <>
            <div className={styles.toolbar}>
                <h2>{result?.ok ? result.total + '곳' : '방문 기록'}</h2>
                <button aria-pressed={query.filter === 'unrated'}
                onClick={() => filter(query.filter === 'unrated' ? 'all' : 'unrated')}>내가 평가할 곳</button>
                <div className={styles.switches}>
                    <button aria-label="사진으로" aria-pressed={!list} onClick={() => view(false)}><LayoutGrid size={18}/></button>
                    <button aria-label="목록으로" aria-pressed={list} onClick={() => view(true)}><List size={18}/></button>
                </div>
            </div>
        </>}
        {kind === 'visited' && legacyCount > 0 &&
            <button onClick={() => open('legacy')}>{copy.legacy} · {legacyCount}곳</button>}
        {pending && <p role="status">{copy.loading}</p>}
        {result && !result.ok && <section className={styles.box}>
            <p role="alert">{message(result)}</p>
            <button onClick={session.refresh}>다시 불러오기</button>
        </section>}
        {empty && !pending && <section className={styles.empty}>
            <span>{wish ? <Bookmark/> : <Camera/>}</span>
            {filtered ? <>
                <h2>조건에 맞는 곳이 없어요</h2>
                <button onClick={() => setQuery({kind, filter:'all'})}>필터 초기화</button>
            </> : legacy ? <h2>확인할 기록이 없어요</h2>
            : wish ? <>
                <h2>다음엔 어디에 갈까요?</h2>
                <button className={styles.primary} onClick={() => open('candidate')}>가볼 곳 저장</button>
            </> : <>
                <h2>{candidateCount ? '가볼 곳에 ' + candidateCount + '곳이 있어요' : '첫 장소를 남겨 볼까요?'}</h2>
                <p>{candidateCount ? '다녀온 뒤 가볼 곳에서 ‘다녀왔어요’를 눌러 주세요.'
                    : '가고 싶은 곳을 모으거나 다녀온 곳을 바로 기록해요.'}</p>
                <button className={styles.primary} onClick={() => candidateCount ? show('wish') : open('candidate')}>
                    {candidateCount ? '가볼 곳 보기' : '가볼 곳 저장'}</button>
                <button onClick={() => open('visited')}>{copy.visited}</button>
            </>}
        </section>}
        {result?.ok && !empty && <Page key={JSON.stringify(query)} query={query} session={session} list={list}
            detail={detail} items={result.items ?? []} hasMore={result.hasMore} offset={0}/>}
    </div>
}
