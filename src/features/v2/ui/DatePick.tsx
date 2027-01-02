import { BottomCTA } from '@/components/ui/BottomCTA'
import { DuriEmpty } from './DuriEmpty'
import { PickChips, PickHeader } from './JournalLoading'
import { ConfirmSheet } from '@/components/ui'
import { PickRow, PickSheet } from './PickRow'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { useRef, useState } from 'react'
import { Dices, Heart, Shuffle } from 'lucide-react'

import type { Place } from '../types'
import type { PickProps } from './types/ui.types'
import { categories, categoryKeys, copy, interests } from './const/journal.const'
import { message } from './utils/journal.utils'
import { compareRegions } from './const/map.const'
import { chooseDate, comparePickRegistration, drawPool, matchesPick, picks, placeName, placeRegion } from './utils/places.utils'
import { MemoryHint } from './pairMemory/MemoryHint'
import { ListState } from './Collection'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PlacePhoto } from './PlaceCard'
import { VirtualList } from './VirtualList'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export const DatePick = ({session,data,detail,saved,open,batch,memories,visible}:PickProps) => {
    const {places,pending,result} = data
    const [segment,setSegment] = useState<(typeof interests)[number]>(batch?.kind === 1 && batch.targets.length > 1 ? 'both' : 'all')
    const [region,setRegion] = useState('')
    const [category,setCategory] = useState('')
    const [filters,setFilters] = useState(false)
    const [active,setActive] = useState('')
    const [draw,setDraw] = useState<{id?:string}>()
    const [confirm,setConfirm] = useState<Place>()
    const [error,setError] = useState('')
    const [menu,setMenu] = useState<{place:Place;initial:'menu'|'visit'}>()
    const [reveal,setReveal] = useState('')
    const lastDraw = useRef<string | undefined>(undefined)
    const partner = session.state.partner?.displayName ?? '상대'
    const labels = {all:'전체',mine:'내 PICK',both:'커플 PICK',partner:partner + ' PICK'}
    const [drawing,setDrawing] = useState(false)
    const filtered = !!region || !!category
    const initial=pending && !result
    const disabled = pending || session.busy || drawing
    const pool = drawPool(places)
    const winner = pool.find(p => p.id === draw?.id)
    const items = places.filter(p => matchesPick(p,segment) &&
        (!region || region === placeRegion(p)) && (!category || category === p.category)).sort(comparePickRegistration)
    const direct = segment === 'both' && batch?.kind === 1 && batch.targets.length > 1
    const select = (id:string) => {
        setActive(id)
        setReveal('')
        setError('')
    }
    const reset = () => { setSegment('all'); setRegion(''); setCategory(''); select('') }
    const choose = async () => {
        setDrawing(true)
        const latest = await data.reload()
        setDrawing(false)
        if (!latest) return
        const id = chooseDate(drawPool(latest),lastDraw.current)?.id
        lastDraw.current = id
        setDraw({id})
    }
    const toggle = async (p:Place, confirmed = false) => {
        setError('')
        if (p.mine && !p.partner && !confirmed) return setConfirm(p)
        const response = await session.save('interest',{id:p.id,value:!p.mine,confirmed})
        if (response.error === 'confirm_removal') return setConfirm(p)
        if (response.error === 'visited' || response.kind === 'visited') {
            setConfirm(undefined)
            return detail({id:p.id})
        }
        if (!response.ok) return setError(message(response))
        setConfirm(undefined)
        if (confirmed && active===p.id) select('')
    }

    return <section className={styles.pickPage}>
        <div className={styles.picker}>
            <div className={styles.bar}>
                <h1>데이트 픽</h1>
                <Button size="text" variant="neutral" className={styles.dice} aria-busy={drawing} disabled={disabled || !result?.ok} onClick={choose}>
                    <Dices size={18}/>
                    <span className={styles.drawLabel}>
                        <span aria-hidden={drawing}>데이트 뽑기</span>
                        {drawing && <Skeleton variant="action" label="뽑는 중"/>}
                    </span>
                </Button>
            </div>
            <PickChips partner={partner} segment={segment} change={value=>{setSegment(value);select('')}}/>
            <ListState session={session} data={data}/>
        </div>
        <section className={styles.choices}>
            {visible && memories && <MemoryHint session={session} places={memories}
                active={!filters && !draw && !confirm && !menu && !direct && !disabled}
                show={id=>detail({id})}/>}
            <PickHeader loading={initial} count={result?.ok?items.length:undefined}
                filters={filters} filtered={filtered} showFilters={()=>setFilters(true)} add={()=>open('candidate')}/>
            {!items.length && result?.ok && <DuriEmpty
                description={places.length?'조건에 맞는 후보가 없어요.':'아직 후보가 없어요.'}
                action={places.length ? <Button variant="neutral" onClick={reset}>전체 후보 보기</Button> :
                    <Button variant="neutral" onClick={() => open('candidate')}>후보 추가</Button>}/>}
            {initial && <Skeleton variant="pickRows" label="후보 불러오는 중"/>}
            {error && !confirm && <p role="alert">{error}</p>}
            <VirtualList items={items} estimate={73} retainId={active}>
                {(p,index) => <PickRow first={index===0} key={p.id} place={p} session={session} disabled={disabled}
                    expanded={active===p.id} reveal={reveal===p.id} onRevealed={()=>setReveal('')}
                    select={()=>select(active===p.id?'':p.id)} more={()=>setMenu({place:p,initial:'menu'})}
                    visit={()=>setMenu({place:p,initial:'visit'})} toggle={()=>toggle(p)}/>}
            </VirtualList>
        </section>
        {menu && <PickSheet {...menu} session={session} close={()=>setMenu(undefined)}
            saved={()=>{setMenu(undefined);select('');saved(menu.place.id)}}
            visited={()=>{setMenu(undefined);detail({id:menu.place.id})}}/>}

        {filters && <BottomSheet title="후보 필터" close={() => setFilters(false)}>
            {initial ? <label>지역<Skeleton variant="action" label="지역 불러오는 중"/></label> : result?.ok && <label>지역<Select aria-label="지역" value={region} onChange={e => { setRegion(e.target.value); select('') }}>
                <option value="">전체 지역</option>
                {[...new Set(places.map(placeRegion))].sort(compareRegions).map(r => r && <option key={r}>{r}</option>)}
            </Select></label>}
            <label>분류<Select aria-label="분류" value={category} onChange={e => { setCategory(e.target.value); select('') }}>
                <option value="">모든 분류</option>
                {categoryKeys.map(c => <option key={c} value={c}>{categories[c]}</option>)}
            </Select></label>
            <BottomCTA layout="row" className={styles.row}>
                <Button variant="neutral" onClick={() => {setRegion('');setCategory('');select('')}}>초기화</Button>
                <Button variant="primary" onClick={() => setFilters(false)}>{initial ? <Skeleton variant="action" label="후보 수 불러오는 중"/> : result?.ok ? items.length+'곳 보기' : '닫기'}</Button>
            </BottomCTA>
        </BottomSheet>}
        {confirm && <ConfirmSheet title="후보에서 뺄까요?" busy={session.busy} close={()=>setConfirm(undefined)}
            description={`마지막 픽을 취소하면 ‘${placeName(confirm)}’이 둘의 후보에서 삭제돼요.`}
            error={error} cancelLabel="그대로 두기" confirmLabel="후보에서 빼기" onConfirm={()=>toggle(confirm,true)}/>}
        {draw && <BottomSheet title="데이트 뽑기" close={() => setDraw(undefined)}>
            <ListState session={session} data={data}/>
            {result?.ok && (winner ? <>
                <div className={styles.winner} key={winner.id}>
                    <PlacePhoto session={session} place={winner} large/>
                    <span className={styles.badge}><Heart size={15}/>{labels[picks(winner)]}</span>
                </div>
                <div className={styles.winnerText} aria-live="polite">
                    <h3>{placeName(winner)}</h3>
                    <small>{<>{placeRegion(winner)}&ensp;{categories[winner.category]}</>}</small>
                    {winner.memo && <p>{winner.memo}</p>}
                </div>
                <BottomCTA layout={pool.length>1?'row':'stack'} className={styles.row}>
                    {pool.length > 1 && <Button variant="neutral" disabled={disabled} onClick={choose}><Shuffle size={17}/>{drawing ? <Skeleton variant="action" label="뽑는 중…"/> : '다시 뽑기'}</Button>}
                    <Button variant="primary" disabled={disabled} onClick={() => {
                        reset(); setActive(winner.id); setReveal(winner.id); setDraw(undefined)
                    }}>이 장소 보기</Button>
                </BottomCTA>
            </> : pool.length ? <Button variant="neutral" disabled={disabled} onClick={choose}>다시 뽑기</Button> :
                <DuriEmpty
                    description="뽑을 후보가 없어요."
                    action={<Button variant="neutral" onClick={() => { setDraw(undefined); open('candidate') }}>{copy.candidate}</Button>}/>)}
        </BottomSheet>}
    </section>
}
