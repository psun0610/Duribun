import { EmptyState } from '@/components/ui/EmptyState'
import { SearchField } from '@/components/ui/SearchField'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button, ErrorState } from '@/components/ui'
import { CalendarDays, Images, MapPin } from 'lucide-react'
import { useMemo, useState } from 'react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { FootprintSort, SortButton } from '../FootprintSort'
import { PlaceCard } from '../PlaceCard'
import { PendingBody } from '../PageLoading'
import { dayLabel } from './utils/day.utils'
import { Skeleton } from '../Skeleton'
import { VirtualList } from '../VirtualList'
import { copy } from '../const/journal.const'
import { dayOrders, sortVisits, type Order } from '../utils/footprintSort'
import { matchesPlace } from '../utils/places.utils'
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
    const [dayOrder,setDayOrder] = useState<typeof dayOrders[number]>('최신순')
    const [query,setQuery] = useState('')
    const term=search ? query.trim().toLowerCase() : ''
    const mode = search || due ? '장소별' : selected
    const clear = () => {
        setQuery('')
        if (search) closeSearch()
        if (due) setDue(false)
    }
    const days = useMemo(()=>daysFrom(places,dayNotes.notes,dayOrder),[places,dayNotes.notes,dayOrder])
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
    const photos = useMemo(()=>mode==='갤러리' ? photosFor(sorted) : [],[mode,sorted])

    const pendingStart=pending && !result
    const waitingForEdit=!!props.editDate && !!day && dayNotes.loading && !day.note
    return <section className={journal.records+' '+s.diary} data-footprints="home" aria-busy={pending}>
        <header className={orderUI.heading+' '+s.heading}>
            <h1>우리의 발자국</h1>
            {mode==='날짜별'
                ? <SortButton scope={mode} options={dayOrders} order={dayOrder} setOrder={setDayOrder}/>
                : <FootprintSort scope={mode} order={order} setOrder={setOrder}/>}
        </header>
        <div className={s.modes}>
            <SegmentedControl variant="custom" ariaLabel="발자국 보기 방식" value={mode}
                onChange={tab=>{setSelected(tab);if(tab!=='장소별') clear()}}
                options={(['날짜별','장소별','갤러리'] as const).map(value=>{
                    const Icon = value==='날짜별'?CalendarDays:value==='장소별'?MapPin:Images
                    return {value,label:value,icon:<Icon size={17} aria-hidden/>}
                })}/>
        </div>

        {(due || search) && <div className={orderUI.heading+' '+s.filters}>
            <small role="status">{rows.length}건</small>
            {due && <Button variant="neutral" className={orderUI.segment} onClick={()=>setDue(false)}
                aria-pressed aria-label="미평가 필터 해제"><span>미평가 ×</span></Button>}
        </div>}
        {search && <div className={journal.row}>
            <SearchField id="visit-search" placeholder="장소 이름, 동네, 분류"
                aria-label="방문 기록 검색" value={query} onChange={e=>setQuery(e.target.value)}
                onKeyDown={e=>{if (e.key==='Escape' && !query) clear()}}/>
            <Button variant="neutral" onClick={()=>{setQuery('');closeSearch()}}>닫기</Button>
        </div>}
        {!!result?.counts?.legacy && <Button variant="neutral" onClick={()=>open('legacy')}>
            {copy.legacy} {result.counts.legacy}곳
        </Button>}
        {dayNotes.failed && mode==='날짜별' && <div className={s.message}>
            <ErrorState message="하루 꾸미기를 불러오지 못했어요." variant="ghost" retry={dayNotes.reload} label="다시 시도하기"/>
        </div>}
        {pendingStart
            ? <Skeleton variant={mode==='장소별'?'list':'album'}/>
            : result?.ok && !rows.length ? <EmptyState variant="compact" className={journal.empty}
                description={term?'일치하는 장소가 없어요.':due?'모든 곳에 후기를 남겼어요.':'아직 발자국이 없어요.'}
                action={due || search ? <Button variant="neutral" onClick={clear}>전체 보기</Button> :
                    <Button variant="neutral" onClick={()=>open('add')}>{copy.add}</Button>}/>
            : mode==='날짜별' ? <VirtualList items={days} estimate={285}>
                {entry=><DateCard key={entry.id} loadingNote={dayNotes.loading} day={entry} session={session} show={()=>selectDate(entry.date)}/>}
            </VirtualList>
            : mode==='갤러리' ? !photos.length ? <p className={s.noPhotos}>아직 사진이 없어요.</p>
                : <VirtualList columns={3} items={photos} className={journal.album} estimate={175}>
                    {(photo,index)=><PhotoTile key={photo.id} item={photo} session={session} number={index+1}
                        show={()=>detail({id:photo.visit.id})}/>}
                </VirtualList>
            : <VirtualList items={rows} estimate={97}
                className={journal.list}>
                {place=><PlaceCard key={place.id} place={place} session={session} list detail={detail}/>}
            </VirtualList>}
        {externalDate && ((!day && pendingStart) || waitingForEdit) && <BottomSheet
            pagePath={'/app/journal/day/'+externalDate+(props.editDate?'/edit':'')}
            title={props.editDate?'하루 꾸미기':dayLabel(externalDate)} close={closeDay}>
            <PendingBody variant={props.editDate?'dayEdit':'day'}/>
        </BottomSheet>}
        {day && !waitingForEdit && <DayDetail startEditing={!dayNotes.failed && !!props.editDate && props.editDate===externalDate} key={day.id} day={day} dayNotes={dayNotes} session={session} close={closeDay}
            detail={detail} reload={data.reload} addOnDate={addOnDate}/>}
    </section>
}
