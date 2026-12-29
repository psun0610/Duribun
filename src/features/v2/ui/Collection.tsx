import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useEffect, useMemo, useState } from 'react'
import { LayoutGrid, List } from 'lucide-react'

import type { CollectionProps } from './types/ui.types'
import { categories, copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { type Order, sortVisits } from './utils/footprintSort'
import { usePlaces } from './hooks/usePlaces'
import { PlaceCard, LegacyCard } from './PlaceCard'
import { VirtualList } from './VirtualList'
import { Skeleton } from './Skeleton'
import { FootprintSort } from './FootprintSort'
import styles from './Journal.module.scss'
import orderUI from './FootprintSort.module.scss'

export const ListState = ({session,data:{result,pending,interrupted,reload}}:Pick<CollectionProps,'session'|'data'>) => {
    if (pending) return result ? <p role="status" className={styles.sr}>{copy.loading}</p> : null
    if (interrupted) return <section className={styles.box}>
        <p role="alert">일부 장소 정보를 불러오지 못했어요.</p>
        <Button variant="neutral" onClick={() => void reload()}>다시 불러오기</Button>
    </section>
    if (result && !result.ok) return <section className={styles.box}>
        <p role="alert">{message(result)}</p>
        <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
    </section>
    return null
}

export const Legacy = ({session,detail}:Pick<CollectionProps,'session'|'detail'>) => {
    const data = usePlaces(session,'legacy')
    return <>
        <ListState session={session} data={data}/>
        {data.pending && !data.result && <Skeleton variant="list"/>}
        {data.result?.ok && !data.places.length && <p>확인할 기록이 없어요</p>}
        <VirtualList items={data.places} estimate={150}>
            {place => <LegacyCard key={place.id} session={session} place={place} detail={detail}/>}
        </VirtualList>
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
        try { return localStorage.getItem(key) !== 'photo' } catch { return true }
    })
    const [query,setQuery] = useState('')
    const term = search ? query.trim().toLowerCase() : ''
    const [order,setOrder] = useState<Order>('최신순')
    const filtered = useMemo(() => {
        const matches = !due && !term ? places : places.filter(p => (!due || !p.myRated) &&
            (!term || [p.name,p.address,p.region,categories[p.category]].join(' ').toLowerCase().includes(term)))
        return sortVisits(matches, order)
    }, [places,due,term,order])
    const dueCount = places.filter(p => !p.myRated).length
    const searching = !!term && places.some(p => p.live === 'loading')
    useEffect(()=>{
        if (!searching) return
        let stop:(()=>void) | undefined
        const timer = setTimeout(()=>{stop=session.api.demand?.expand('visited')},400)
        return ()=>{ clearTimeout(timer); stop?.() }
    },[searching,term,session.api])
    const legacyCount = result?.counts?.legacy ?? 0
    const view = (asList:boolean) => {
        setList(asList)
        try { localStorage.setItem(key,asList ? 'list' : 'photo') } catch { /* session only */ }
    }
    const clear = () => { setQuery(''); closeSearch() }
    return <section className={styles.records} data-footprints="home" aria-busy={pending}>
        <div className={orderUI.heading}>
            <h1>전체 발자국 <small aria-live="polite">{result?.ok ? filtered.length : ''}</small></h1>
            {(due || dueCount>0) && <Button variant="neutral" type="button" className={orderUI.segment}
                aria-pressed={due} onClick={()=>setDue(!due)}>
                <span>내 차례 <b>{dueCount}</b></span>
            </Button>}
            <Button variant="neutral" type="button" className={orderUI.mode} onClick={()=>view(!list)}
                aria-label={list ? '사진 보기' : '목록 보기'}>
                {list ? <LayoutGrid size={19} aria-hidden/> : <List size={20} aria-hidden/>}
            </Button>
            <FootprintSort scope="전체 발자국" order={order} setOrder={setOrder}/>
        </div>
        {search && <div className={styles.row}>
            <Input id="visit-search" type="search" aria-label="방문 기록 검색" placeholder="장소 이름, 동네, 분류"
                value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
                    if (e.key === 'Escape' && !query) clear()
                }}/>
            <Button variant="neutral" onClick={clear}>닫기</Button>
        </div>}
        {pending && !result && <Skeleton variant={list ? 'list' : 'album'}/>}
        {legacyCount > 0 && <Button variant="neutral" onClick={() => open('legacy')}>{copy.legacy}&ensp;{legacyCount}곳</Button>}
        {searching && <p role="status">장소 검색 중…</p>}
        {result?.ok && !filtered.length && !searching && <section className={styles.empty}>
            {due || term ? <>
                <p>{term ? '일치하는 장소가 없어요.' : '지금은 내 차례인 곳이 없어요.'}</p>
                <Button variant="neutral" onClick={() => { setDue(false); clear() }}>전체 보기</Button>
            </> : <>
                <p>아직 발자국이 없어요.</p>
                <Button variant="neutral" onClick={() => open('add')}>{copy.add}</Button>
            </>}
        </section>}
        {!!filtered.length && <VirtualList items={filtered} columns={list ? 1 : 3} estimate={list ? 97 : 60}
            className={list ? styles.list : styles.album}>
            {place => <PlaceCard key={place.id} place={place} session={session} list={list} detail={detail}/>}
        </VirtualList>}
    </section>
}
