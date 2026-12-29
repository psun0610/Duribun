import { PickSource } from './social/Discover'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { PUSH_COPY } from './const/push.const'
import pushStyles from './Push.module.scss'
import { useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { Check, ChevronLeft, ChevronRight, Dices, Ellipsis, Heart, Plus, Shuffle, SlidersHorizontal } from 'lucide-react'

import type { Filter, Place } from '../types'
import type { PickProps } from './types/ui.types'
import { categories, categoryKeys, copy, interests } from './const/journal.const'
import { message } from './utils/journal.utils'
import { chooseDate, drawPool, labelPending, picks, placeName, placeRegion, shortRegion } from './utils/places.utils'
import { MemoryHint } from './pairMemory/MemoryHint'
import { ListState } from './Collection'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PlacePhoto } from './PlaceCard'
import { VirtualList } from './VirtualList'
import { PLACE_LOADING, PlaceSkeleton, Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export const DatePick = ({session,data,detail,visit,open,batch,memories,visible}:PickProps) => {
    const {places,pending,result} = data
    const [segment,setSegment] = useState<Filter | 'new'>(batch?.kind === 1 && batch.targets.length > 1 ? 'both' : 'all')
    const [region,setRegion] = useState('')
    const [category,setCategory] = useState('')
    const [filters,setFilters] = useState(false)
    const filtering = filters || !!region || !!category
    const resolving = filtering && places.some(labelPending)
    useEffect(()=>resolving && visible !== false ? session.api.demand?.expand('candidate') : undefined,[resolving,visible,session.api])
    const [active,setActive] = useState('')
    const [draw,setDraw] = useState<{id?:string}>()
    const [confirm,setConfirm] = useState<Place>()
    const [error,setError] = useState('')
    const start = useRef<number | null>(null)
    const deck = useRef<HTMLElement>(null)
    const lastDraw = useRef<string | undefined>(undefined)
    const partner = session.state.partner?.displayName ?? '상대'
    const labels = {mine:'나만',both:'둘 다',partner:partner + '만'}
    const [drawing,setDrawing] = useState(false)
    const disabled = pending || session.busy || drawing
    const pool = drawPool(places)
    const winner = pool.find(p => p.id === draw?.id)
    const drawingPlace = labelPending(winner)
    const removing = confirm && labelPending(confirm) ? places.find(p => p.id === confirm.id) : confirm
    const items = places.filter(p => (segment === 'all' || picks(p) === segment ||
        (segment === 'new' && session.push?.fresh.candidates.has(p.id) && p.partner && !p.mine)) &&
        (!region || region === placeRegion(p)) && (!category || category === p.category))
    const place = items.find(p => p.id === active) ?? items[0]
    const loading = labelPending(place)
    const direct = segment === 'new' || (segment === 'both' && batch?.kind === 1 && batch.targets.length > 1)
    const reset = () => { setSegment('all'); setRegion(''); setCategory('') }
    const select = (id:string) => {
        setActive(id)
        setError('')
        requestAnimationFrame(() => {
            deck.current?.focus({preventScroll:true})
            deck.current?.scrollIntoView({block:'nearest'})
        })
    }
    const cycle = (delta:number) => {
        if (items.length > 1 && !disabled) setActive(items[(items.indexOf(place)+delta+items.length)%items.length].id)
        setError('')
    }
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
        if (segment !== 'all' && p.partner) setSegment(p.mine ? 'partner' : 'both')
        setActive(p.id)
    }

    return <section className={styles.panels}>
        <div className={`${styles.side} ${styles.picker}`}>
            <div className={styles.bar}>
                <h1>데이트 픽</h1>
                <Button variant="neutral" className={styles.dice} disabled={disabled || !result?.ok} onClick={choose}>
                    <Dices size={18}/>{drawing ? <Skeleton variant="action" label="뽑는 중…"/> : '데이트 뽑기'}
                </Button>
            </div>
            <div className={styles.pickTabs + (session.push ? ' ' + pushStyles.candidates : '')} role="group" aria-label="픽한 사람">
                {interests.map(([value,label]) => <Button variant="neutral" key={value} aria-pressed={segment === value}
                    onClick={() => setSegment(value)}><span>{value === 'partner' ? labels.partner : label}</span></Button>)}
                {session.push && <Button variant="neutral" aria-pressed={segment === 'new'}
                    onClick={() => setSegment('new')}><span>{PUSH_COPY.newPicks}</span></Button>}
            </div>
            <ListState session={session} data={data}/>
            {segment === 'new' && !session.push?.value && session.push?.error &&
                <section className={styles.box}>
                    <p role="alert">새 후보를 불러오지 못했어요.</p>
                    <Button variant="neutral" onClick={session.push.reload}>다시 불러오기</Button>
                </section>}
            {pending && !result && !direct && <Skeleton variant="deck" label="데이트 픽 불러오는 중"/>}
            {!place && resolving && <Skeleton variant="deck"/>}
            {!place && !resolving && result?.ok && (segment !== 'new' || session.push?.value) && <section className={styles.empty}>
                <Image unoptimized loading="eager" src="/duri/hello.webp" alt="" width={100} height={112}/>
                {places.length ? <>
                    <p>{segment === 'new' && !region && !category ? '새 후보를 모두 확인했어요.' : '조건에 맞는 후보가 없어요.'}</p><Button variant="neutral" onClick={reset}>전체 후보 보기</Button>
                </> : <>
                    <p>아직 후보가 없어요.</p><Button variant="neutral" onClick={() => open('candidate')}>후보 추가</Button>
                </>}
            </section>}
            {place && !direct && <>
                <article ref={deck} className={styles.deck} tabIndex={-1} aria-label={loading ? PLACE_LOADING : placeName(place)}
                    aria-busy={loading || undefined}
                    onPointerDown={e => {
                        if ((e.target as Element).closest('button')) return
                        start.current = e.clientX
                        e.currentTarget.setPointerCapture(e.pointerId)
                    }}
                    onPointerCancel={() => { start.current = null }}
                    onPointerUp={e => {
                        const delta = e.clientX - (start.current ?? e.clientX)
                        if (Math.abs(delta) > 45) cycle(delta < 0 ? 1 : -1)
                        start.current = null
                    }}>
                    <div ref={session.api.demand?.watch(place)} key={place.id} className={styles.cover}><PlacePhoto session={session} place={place} large priority/></div>
                    <div className={styles.pickInfo} aria-live="polite" aria-atomic="true">
                        <span>
                            {place.mine ? place.partner ? '둘 다 픽한 곳' : '내가 픽한 곳' : partner + '가 픽한 곳'}
                        </span>
                        <h2>{loading ? <PlaceSkeleton field="name"/> : placeName(place)}</h2>
                        <PickSource session={session} placeId={place.id}/>
                        <p>{place.memo || (loading ? <PlaceSkeleton field="region"/> : [shortRegion(place),categories[place.category]].join('\u2002'))}</p>
                    </div>
                    <div className={styles.pickActions}>
                        <Button variant="neutral" aria-label="후보 자세히 보기" onClick={() => detail({id:place.id})}><Ellipsis size={20}/></Button>
                        <Button variant="neutral" aria-pressed={place.mine} className={styles.like}
                            aria-label={place.mine ? '내 픽 취소' : '나도 픽하기'} disabled={disabled}
                            onClick={() => toggle(place)}><Heart size={22}/></Button>
                    </div>
                </article>
                <div className={styles.cycle}>
                    <Button variant="neutral" aria-label="이전 후보" disabled={disabled || items.length < 2} onClick={() => cycle(-1)}><ChevronLeft size={20}/></Button>
                    <Button variant="neutral" disabled={disabled}
                        onClick={() => visit(place)}><Check size={19}/>다녀왔어요</Button>
                    <Button variant="neutral" aria-label="다음 후보" disabled={disabled || items.length < 2} onClick={() => cycle(1)}><ChevronRight size={20}/></Button>
                </div>
                {error && !confirm && <p role="alert">{error}</p>}
            </>}
        </div>
        <section className={styles.choices}>
            {visible && memories && <MemoryHint session={session} places={memories}
                active={!filters && !draw && !confirm && !direct && !disabled}
                show={id=>detail({id})}/>}
            <div className={styles.bar}>
                <h2>후보 <span aria-live="polite">{result?.ok ? items.length : ''}</span></h2>
                <div>
                    <Button variant="neutral" aria-pressed={!!region || !!category} onClick={() => setFilters(true)}><SlidersHorizontal size={16}/>필터</Button>
                    <Button variant="neutral" aria-label="후보 추가" onClick={() => open('candidate')}><Plus size={20}/></Button>
                </div>
            </div>
            {pending && !result && <Skeleton variant="list" label="후보 불러오는 중"/>}
            <VirtualList items={items} estimate={70}>
                {p => <Button variant="neutral" ref={session.api.demand?.watch(p)} key={p.id} className={styles.mini} aria-pressed={direct ? undefined : p.id === place?.id}
                    aria-busy={labelPending(p) || undefined} aria-label={labelPending(p) ? PLACE_LOADING : undefined}
                    onClick={() => direct || session.push?.fresh.picks.has(p.id) ? detail({id:p.id}) : select(p.id)}>
                    <span className={styles.thumbnail}>
                        <PlacePhoto session={session} place={p}/>
                        {!direct && p.id===place?.id && <Check className={styles.activePick} size={21} strokeWidth={3} aria-hidden/>}
                    </span>
                    <span className={styles.summary}>
                        <b>{labelPending(p) ? <PlaceSkeleton field="name"/> : placeName(p)}</b>
                        <small>{labelPending(p) ? <PlaceSkeleton field="region"/> : <>{shortRegion(p)}&ensp;{categories[p.category]}</>}</small>
                    </span>
                    {segment !== 'new' && (session.push?.fresh.picks.has(p.id)
                        ? <small className={pushStyles.activity} data-new="true">
                            <span className={pushStyles.badge} role="img" aria-label={PUSH_COPY.newActivity}/>
                            {p.mine ? '둘 다 픽' : PUSH_COPY.newPicks}
                        </small>
                        : <span>{p.mine && p.partner && <Heart size={16}/>}{labels[picks(p)]}</span>)}
                    {direct && <ChevronRight size={16} aria-hidden/>}
                </Button>}
            </VirtualList>
        </section>

        {filters && <BottomSheet title="후보 필터" close={() => setFilters(false)}>
            {resolving && <p role="status">지역과 분류를 확인하고 있어요.</p>}
            <label>지역<Select aria-label="지역" value={region} onChange={e => setRegion(e.target.value)}>
                <option value="">전체 지역</option>
                {[...new Set(places.filter(p => !labelPending(p)).map(placeRegion))].map(r => r && <option key={r}>{r}</option>)}
            </Select></label>
            <label>분류<Select aria-label="분류" value={category} onChange={e => setCategory(e.target.value)}>
                <option value="">모든 분류</option>
                {categoryKeys.map(c => <option key={c} value={c}>{categories[c]}</option>)}
            </Select></label>
            <div className={styles.row}>
                <Button variant="neutral" onClick={() => {setRegion('');setCategory('')}}>초기화</Button>
                <Button variant="primary" onClick={() => setFilters(false)}>{items.length}곳 보기</Button>
            </div>
        </BottomSheet>}
        {confirm && <BottomSheet title="후보에서 뺄까요?" busy={session.busy} close={() => setConfirm(undefined)}>
            <p>마지막 픽을 취소하면 ‘{labelPending(removing) ? <PlaceSkeleton field="name"/> : removing ? placeName(removing) : '이 장소'}’이 둘의 후보에서 삭제돼요.</p>
            {error && <p role="alert">{error}</p>}
            <Button variant="neutral" disabled={session.busy} onClick={() => setConfirm(undefined)}>그대로 두기</Button>
            <Button variant="dark" disabled={session.busy || labelPending(removing)} onClick={() => toggle(confirm,true)}>후보에서 빼기</Button>
        </BottomSheet>}
        {draw && <BottomSheet title="데이트 뽑기" close={() => setDraw(undefined)}>
            <ListState session={session} data={data}/>
            {segment === 'new' && !session.push?.value && session.push?.error &&
                <section className={styles.box}>
                    <p role="alert">새 후보를 불러오지 못했어요.</p>
                    <Button variant="neutral" onClick={session.push.reload}>다시 불러오기</Button>
                </section>}
            {result?.ok && (winner ? <>
                <div ref={session.api.demand?.watch(winner)} className={styles.winner} key={winner.id}>
                    <PlacePhoto session={session} place={winner} large/>
                    <span className={styles.badge}><Heart size={15}/>{labels[picks(winner)]}</span>
                </div>
                <div className={styles.winnerText} aria-live="polite" aria-busy={drawingPlace || undefined}>
                    <h3 aria-label={drawingPlace ? PLACE_LOADING : undefined}>{drawingPlace ? <PlaceSkeleton field="name"/> : placeName(winner)}</h3>
                    <small>{drawingPlace ? <PlaceSkeleton field="region"/> : <>{placeRegion(winner)}&ensp;{categories[winner.category]}</>}</small>
                    {winner.memo && <p>{winner.memo}</p>}
                </div>
                <div className={styles.row}>
                    {pool.length > 1 && <Button variant="neutral" disabled={disabled} onClick={choose}><Shuffle size={17}/>{drawing ? <Skeleton variant="action" label="뽑는 중…"/> : '다시 뽑기'}</Button>}
                    <Button variant="primary" disabled={disabled} onClick={() => {
                        reset(); select(winner.id); setDraw(undefined)
                    }}>이 장소 보기</Button>
                </div>
            </> : pool.length ? <Button variant="neutral" disabled={disabled} onClick={choose}>다시 뽑기</Button> :
                <div className={styles.empty}>
                    <Image unoptimized loading="eager" src="/duri/hello.webp" alt="" width={100} height={112}/>
                    <p>뽑을 후보가 없어요.</p>
                    <Button variant="neutral" onClick={() => { setDraw(undefined); open('candidate') }}>{copy.candidate}</Button>
                </div>)}
        </BottomSheet>}
    </section>
}
