import { useState } from 'react'
import { Info, LayoutGrid, List, Mail } from 'lucide-react'

import type { Place } from '../types'
import type { CollectionProps } from './types/ui.types'
import { categories, copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { usePlaces } from './hooks/usePlaces'
import { PlaceCard, LegacyCard } from './PlaceCard'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export const ListState = ({session,data:{result,pending}}:Pick<CollectionProps,'session'|'data'>) => {
    if (pending) return result ? <p role="status" className={styles.sr}>{copy.loading}</p> : null
    if (result && !result.ok) return <section className={styles.box}>
        <p role="alert">{message(result)}</p>
        <button onClick={session.refresh}>다시 불러오기</button>
    </section>
    return null
}

export const Legacy = ({session,detail}:Pick<CollectionProps,'session'|'detail'>) => {
    const data = usePlaces(session,'legacy')
    return <>
        <ListState session={session} data={data}/>
        {data.pending && !data.result && <Skeleton variant="list"/>}
        {data.result?.ok && !data.places.length && <p>확인할 기록이 없어요</p>}
        {data.places.map(place => <LegacyCard key={place.id} session={session} place={place} detail={detail}/>)}
    </>
}

interface Props extends CollectionProps {
    search: boolean
    closeSearch: () => void
    due: boolean
    setDue: (next:boolean) => void
}

export const Collection = ({session,data,open,detail,search,closeSearch,due,setDue}:Props) => {
    const {places,result,pending} = data
    const key = 'duribun.photo-view.' + session.state.self?.id
    const [list,setList] = useState(() => {
        try { return localStorage.getItem(key) === 'list' } catch { return false }
    })
    const [query,setQuery] = useState('')
    const term = search ? query.trim().toLowerCase() : ''
    const filtered = places.filter(p => (!due || !p.myRated) &&
        [p.name,p.address,p.region,categories[p.category]].join(' ').toLowerCase().includes(term))
    const legacyCount = result?.counts?.legacy ?? 0
    const view = () => {
        setList(!list)
        try { localStorage.setItem(key,list ? 'photo' : 'list') } catch { /* session only */ }
    }
    const clear = () => { setQuery(''); closeSearch() }
    const group = (rows:Place[]) => !!rows.length && <div className={list ? styles.list : styles.album}>
        {rows.map(place => <PlaceCard key={place.id} place={place} session={session} list={list} detail={detail}/>)}
    </div>
    const unknown = filtered.filter(p => !p.date)
    return <section className={styles.records} aria-busy={pending}>
        <div className={styles.bar}>
            <h1>전체 발자국 <span aria-live="polite">{result?.ok ? filtered.length : ''}</span></h1>
            <div>
                <button className={styles.due} aria-pressed={due} onClick={() => setDue(!due)}>
                    <Mail size={16} aria-hidden/>내 차례 <b>{result?.ok ? places.filter(p => !p.myRated).length : ''}</b>
                </button>
                <button aria-label={list ? '사진 보기' : '목록 보기'} onClick={view}>
                    {list ? <LayoutGrid size={19}/> : <List size={19}/>}
                </button>
                <button aria-label="도장 의미 보기" onClick={() => open('legend')}><Info size={18}/></button>
            </div>
        </div>
        {search && <div className={styles.row}>
            <input id="visit-search" type="search" aria-label="방문 기록 검색" placeholder="장소 이름, 동네, 분류"
                value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
                    if (e.key === 'Escape' && !query) clear()
                }}/>
            <button onClick={clear}>닫기</button>
        </div>}
        {pending && !result && <Skeleton variant={list ? 'list' : 'album'}/>}
        {legacyCount > 0 && <button onClick={() => open('legacy')}>{copy.legacy}&ensp;{legacyCount}곳</button>}
        {result?.ok && !filtered.length && <section className={styles.empty}>
            {due || term ? <>
                <p>{term ? '일치하는 장소가 없어요.' : '내가 남길 별점은 모두 채웠어요.'}</p>
                <button onClick={() => { setDue(false); clear() }}>전체 보기</button>
            </> : <>
                <p>아직 발자국이 없어요.</p>
                <button onClick={() => open('add')}>{copy.add}</button>
            </>}
        </section>}
        {group(filtered.filter(p => p.date))}
        {!!unknown.length && <><h2>날짜 모름</h2>{group(unknown)}</>}
    </section>
}
