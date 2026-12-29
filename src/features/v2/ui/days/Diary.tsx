import { LayoutGrid, List } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Button, Input } from '@/components/ui'
import { FootprintSort } from '../FootprintSort'
import { PlaceCard } from '../PlaceCard'
import { Skeleton } from '../Skeleton'
import { VirtualList } from '../VirtualList'
import { copy } from '../const/journal.const'
import { sortVisits, type Order } from '../utils/footprintSort'
import { labelPending, matchesPlace } from '../utils/places.utils'
import { PhotoTile, DateCard } from './Tiles'
import { DayDetail } from './DayDetail'
import { daysFrom, photosFor, uniquePlaces } from './utils/day.utils'
import type { DiaryProps, Mode } from './types/day.types'
import journal from '../Journal.module.scss'
import orderUI from '../FootprintSort.module.scss'
import s from './Diary.module.scss'

export function Diary(props:DiaryProps) {
    const {data,session,search,closeSearch,due,setDue,detail,open,externalDate,clearDate,dayNotes,addOnDate}=props
    const {places,pending,result} = data
    const [selected,setSelected] = useState<Mode>('날짜별')
    const [date,selectDate] = useState<string>()
    const [order,setOrder] = useState<Order>('최신순')
    const storageKey = 'duribun.diary-grid.'+session.state.self?.id
    const [grid,setGrid] = useState(()=>{
        try {return localStorage.getItem(storageKey)==='grid'} catch {return false}
    })
    const [query,setQuery] = useState('')
    const term=search ? query.trim().toLowerCase() : ''
    const mode = search || due ? '장소별' : selected
    const clear = () => {
        setQuery('')
        if (search) closeSearch()
        if (due) setDue(false)
    }
    const changeView = () => {
        setGrid(!grid)
        try { localStorage.setItem(storageKey,grid ? 'list' : 'grid') } catch { /* session only */ }
    }
    const days = useMemo(()=>daysFrom(places,dayNotes.notes),[places,dayNotes.notes])
    const targetDate = externalDate ?? date
    const day=targetDate===undefined ? undefined : days.find(row=>row.date===targetDate)
    const closeDay=()=>{
        selectDate(undefined)
        if (externalDate!==undefined) clearDate()
    }
    const sorted = useMemo(()=>sortVisits(places.filter(place=>
        (!due || !place.myRated) && (!term || matchesPlace(place,term))
    ), order),[places,order,due,term])
    const rows = useMemo(()=>uniquePlaces(sorted),[sorted])
    const photos = useMemo(()=>mode==='사진' ? photosFor(sorted) : [],[mode,sorted])
    const searching=!!term && places.some(labelPending)
    useEffect(()=>{
        if (!searching) return
        let stop:(()=>void)|undefined
        const timer=setTimeout(()=>{stop=session.api.demand?.expand('visited')},400)
        return ()=>{clearTimeout(timer);stop?.()}
    },[searching,term,session.api])

    const pendingStart=pending && !result
    return <section className={journal.records+' '+s.diary} data-footprints="home" aria-busy={pending}>
        <div className={orderUI.heading+' '+s.modes}>
            <h1 className={journal.sr}>우리의 기록</h1>
            <div className={journal.pickTabs} role="group" aria-label="우리의 기록">
                {(['날짜별','장소별','사진'] as const).map(tab=>
                    <Button variant="custom" key={tab} aria-pressed={mode===tab}
                        onClick={()=>{setSelected(tab);if (tab!=='장소별') clear()}}>
                        <span>{tab}</span>
                    </Button>)}
            </div>
            {mode!=='날짜별' && <div className={s.actions}>
                <FootprintSort scope={mode} order={order} setOrder={setOrder}/>
                {mode==='장소별' && <Button variant="custom" className={s.gridButton} onClick={changeView}
                    aria-label={grid?'장소별 목록 보기':'장소별 격자 보기'}>
                    {grid ? <List size={18}/> : <LayoutGrid size={17}/>}
                </Button>}
            </div>}
        </div>

        {(due || search) && <div className={orderUI.heading+' '+s.filters}>
            <small role="status">{rows.length}건</small>
            {due && <Button variant="neutral" className={orderUI.segment} onClick={()=>setDue(false)}
                aria-pressed aria-label="미평가 필터 해제"><span>미평가 ×</span></Button>}
        </div>}
        {search && <div className={journal.row}>
            <Input id="visit-search" type="search" placeholder="장소 이름, 동네, 분류" autoComplete="off"
                aria-label="방문 기록 검색" value={query} onChange={e=>setQuery(e.target.value)}
                onKeyDown={e=>{if (e.key==='Escape' && !query) clear()}}/>
            <Button variant="neutral" onClick={()=>{setQuery('');closeSearch()}}>닫기</Button>
        </div>}
        {!!result?.counts?.legacy && <Button variant="neutral" onClick={()=>open('legacy')}>
            {copy.legacy} {result.counts.legacy}곳
        </Button>}
        {dayNotes.failed && mode==='날짜별' && <div className={s.message}>
            <p role="alert">하루 꾸미기를 불러오지 못했어요.</p>
            <Button variant="ghost" onClick={dayNotes.reload}>다시 시도하기</Button>
        </div>}
        {pendingStart || (mode==='날짜별' && dayNotes.loading) || (searching && !rows.length)
            ? <Skeleton variant={mode==='장소별'&&!grid?'list':'album'}/>
            : result?.ok && !rows.length ? <section className={journal.empty}>
                <p>{term?'일치하는 장소가 없어요.':due?'모든 곳에 후기를 남겼어요.':'아직 발자국이 없어요.'}</p>
                {due || search ? <Button variant="neutral" onClick={clear}>전체 보기</Button> :
                    <Button variant="neutral" onClick={()=>open('add')}>{copy.add}</Button>}
            </section>
            : mode==='날짜별' ? <VirtualList items={days} estimate={285}>
                {entry=><DateCard key={entry.id} day={entry} session={session} show={()=>selectDate(entry.date)}/>}
            </VirtualList>
            : mode==='사진' ? !photos.length ? <p className={s.noPhotos}>아직 사진이 없어요.</p>
                : <VirtualList columns={3} items={photos} className={journal.album} estimate={175}>
                    {(photo,index)=><PhotoTile key={photo.id} item={photo} session={session} number={index+1}
                        show={()=>detail({id:photo.visit.id})}/>}
                </VirtualList>
            : <VirtualList items={rows} columns={grid?3:1} estimate={grid?165:97}
                className={grid ? journal.album : journal.list}>
                {place=><PlaceCard key={place.id} place={place} session={session} list={!grid} detail={detail}/>}
            </VirtualList>}
        {day && <DayDetail key={day.id} day={day} dayNotes={dayNotes} session={session} close={closeDay}
            detail={detail} reload={data.reload} addOnDate={addOnDate}/>}
    </section>
}
