import { EmptyState } from '@/components/ui/EmptyState'
import { SearchField } from '@/components/ui/SearchField'
import { Button, ErrorState } from '@/components/ui'
import { useMemo, useState } from 'react'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { ChoiceSheet, FootprintSort, SortButton } from '../FootprintSort'
import { venueScores } from '../utils/venueScores'
import { FootprintRow } from '../FootprintRow'
import { Regions } from './Regions'
import { PendingBody } from '../PageLoading'
import { DayHeadingLoading } from './DayMeta'
import { Skeleton as Bone } from '@/components/ui/Skeleton'
import v from '../Visits.module.scss'
import { FootprintHeader, FootprintBodyLoading } from './FootprintHeader'
import { useJournalChoice } from '../hooks/useJournalChoice'
import { VirtualList } from '../VirtualList'
import { copy } from '../const/journal.const'
import { dayOrders, sortVisits, type Order } from '../utils/footprintSort'
import { matchesPlace } from '../utils/places.utils'
import { PhotoTile, DateCard } from './Tiles'
import { DayDetail } from './DayDetail'
import { daysFrom, galleryPhotos, uniquePlaces } from './utils/day.utils'
import type { DiaryProps, Mode } from './types/day.types'
import journal from '../Journal.module.scss'
import s from './Diary.module.scss'

const modes:readonly Mode[]=['지역별','날짜별','장소별','갤러리']
export function Diary(props:DiaryProps) {
    const {data,session,search,closeSearch,due,setDue,detail,open,externalDate,clearDate,dayNotes,addOnDate}=props
    const {pending,result}=data
    const atlas=!!props.scope
    const [choosing,showModes]=useState(false)
    const [selected,setSelected]=useJournalChoice<Mode>(session,atlas?'map-view':'view',atlas
        ? ['장소별','지역별','날짜별','갤러리'] : ['날짜별','장소별','갤러리','지역별'])
    const [date,selectDate] = useState<string>()
    const [order,setOrder] = useState<Order>('최신순')
    const [dayOrder,setDayOrder] = useState<typeof dayOrders[number]>('최신순')
    const [query,setQuery] = useState('')
    const term=search ? query.trim().toLowerCase() : ''
    const [searchMode,setSearchMode]=useState<Mode>('장소별')
    const mode = search ? searchMode : selected
    // Keep every region accessible after zooming into a group.
    const places=mode==='지역별' ? data.places : (props.scope ?? data.places)
    const dueCount=places.filter(p=>!p.optionalRevisit && !p.myRated).length
    const clear = () => {
        setQuery('')
        if (search) closeSearch()
        if (due) setDue(false)
    }
    const targetDate = externalDate ?? date
    // Editing a day must never drop other stops outside the map or current filter.
    const day=useMemo(()=>targetDate===undefined ? undefined :
        daysFrom(data.places,dayNotes.notes).find(row=>row.date===targetDate),[targetDate,data.places,dayNotes.notes])
    const closeDay=()=>{
        selectDate(undefined)
        if (externalDate!==undefined) clearDate()
    }
    const scores=useMemo(()=>venueScores(data.places),[data.places])
    const sorted = useMemo(()=>sortVisits(places.filter(place=>
        (!due || (!place.optionalRevisit && !place.myRated)) && (!term || matchesPlace(place,term))
    ), order, mode==='장소별'||mode==='지역별' ? scores : undefined),[places,order,due,term,mode,scores])
    const rows=useMemo(()=>mode==='장소별'?uniquePlaces(sorted):sorted,[mode,sorted])
    const days=useMemo(()=>mode==='날짜별'?daysFrom(sorted,dayNotes.notes,dayOrder):[],[mode,sorted,dayNotes.notes,dayOrder])
    const photos = useMemo(()=>mode==='갤러리' ? galleryPhotos(sorted) : [],[mode,sorted])

    const total=mode==='날짜별'?days.length:mode==='갤러리'?photos.length:rows.length
    const pendingStart=pending && !result
    const waitingForEdit=!!props.editDate && !!day && dayNotes.loading && !day.note
    return <section className={journal.records+' '+s.diary} data-footprints={atlas?"map":"home"} data-mode={mode} aria-busy={pending}>
        <FootprintHeader mode={mode} pending={pendingStart} total={result?.ok?total:undefined}
            due={due} dueCount={dueCount} toggleDue={()=>setDue(!due)} choosing={choosing} choose={()=>showModes(true)}>
                {mode==='날짜별'
                    ? <SortButton scope={mode} options={dayOrders} order={dayOrder} setOrder={setDayOrder}/>
                    : <FootprintSort scope={mode} order={order} setOrder={setOrder}/>}
        </FootprintHeader>
        {choosing && <ChoiceSheet title="보기" current={mode} options={modes} close={()=>showModes(false)}
            select={value=>{
                setSelected(value)
                if(search)setSearchMode(value)
            }}/>}
        {search && <div className={journal.row}>
            <SearchField id="visit-search" placeholder="장소 이름, 동네, 분류"
                aria-label="방문 기록 검색" value={query} onChange={e=>setQuery(e.target.value)}
                onKeyDown={e=>{if (e.key==='Escape' && !query) clear()}}/>
            <Button variant="neutral" onClick={()=>{setQuery('');closeSearch()}}>닫기</Button>
        </div>}
        {!atlas && !!result?.counts?.legacy && <Button variant="neutral" onClick={()=>open('legacy')}>
            {copy.legacy} {result.counts.legacy}곳
        </Button>}
        {dayNotes.failed && mode==='날짜별' && <div className={s.message}>
            <ErrorState message="하루 꾸미기를 불러오지 못했어요." variant="ghost" retry={dayNotes.reload} label="다시 시도하기"/>
        </div>}
        {pendingStart
            ? <FootprintBodyLoading mode={mode}/>
            : result?.ok && !sorted.length ? <EmptyState variant="compact" className={journal.empty}
                description={term?'일치하는 장소가 없어요.':due?'모든 곳에 후기를 남겼어요.':atlas && data.places.length?'화면 안에 기록이 없어요.':'아직 발자국이 없어요.'}
                action={due || search ? <Button variant="neutral" onClick={clear}>전체 보기</Button> :
                    <Button variant="neutral" onClick={()=>open('add')}>{copy.add}</Button>}/>
            : mode==='지역별' ? <Regions scores={scores} visits={sorted} session={session} onOpen={id=>detail({id})} chooseArea={props.chooseArea}/>
            : mode==='날짜별' ? <VirtualList items={days} estimate={285}>
                {entry=><DateCard key={entry.id} resolving={pending} day={entry} session={session} show={()=>selectDate(entry.date)}/>}
            </VirtualList>
            : mode==='갤러리' ? !photos.length ? <p className={s.noPhotos}>아직 사진이 없어요.</p>
                : <VirtualList columns={3} items={photos} className={journal.album} estimate={175}>
                    {(photo,index)=><PhotoTile key={photo.id} item={photo} session={session} number={index+1}
                        show={()=>detail({id:photo.visit.id})}/>}
                </VirtualList>
            : <VirtualList items={rows} estimate={122}
                className={journal.list}>
                {place=><FootprintRow scores={scores} key={place.id} place={place} session={session} onOpen={id=>detail({id})}/>}
            </VirtualList>}
        {externalDate && ((!day && pendingStart) || waitingForEdit) && <BottomSheet
            pagePath={'/app/journal/day/'+externalDate+(props.editDate?'/edit':'')}
            className={props.editDate?undefined:v.detail}
            title={props.editDate?'하루 꾸미기':'데이트 상세'} heading={props.editDate?undefined:<DayHeadingLoading/>}
            headerAction={props.editDate?undefined:<Bone className={v.loadingMenu}/>} close={closeDay}>
            <PendingBody path={'day/'+externalDate} variant={props.editDate?'dayEdit':'day'}/>
        </BottomSheet>}
        {day && !waitingForEdit && <DayDetail startEditing={!dayNotes.failed && !!props.editDate && props.editDate===externalDate} key={day.id} day={day} dayNotes={dayNotes} session={session} close={closeDay}
            detail={detail} reload={data.reload} addOnDate={addOnDate}/>}
    </section>
}
