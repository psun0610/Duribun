'use client'

import { AddPlaceMenu } from './JournalMenus'
import { Button, ErrorState } from '@/components/ui'
import { Account } from './Account'
import { Ranking } from './Ranking'
import { Register } from './Register'
import { Notebook } from './Notebook'
import dynamic from 'next/dynamic'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { entryPath } from './hooks/pagePath'
import { PullRefresh } from './PullRefresh'
import { SessionArtwork } from './utils/SessionArtwork'
import { PlacePage } from './PlacePage'
import { PageLoading, PendingBody } from './PageLoading'
import { ReportPage } from './reports/ReportPage'
import { JournalLoading, PickLoading, DiscoverLoading } from './JournalLoading'
import { Compass, Heart, Home, Map, Plus, Search, UserRound } from 'lucide-react'

import { BrandMark } from '@/components/BrandMark'
import type { Api, Entry, Session, Sheet, Tab, Target, MapViewProps } from './types/ui.types'
import { copy } from './const/journal.const'
import { dayInKorea, message } from './utils/journal.utils'
import { homeArea } from './utils/homeMap'
import { latestRecord } from './utils/places.utils'
import { growthMoment, type Progress } from './utils/growth.utils'
import { petName } from './utils/petName'
import { useModalDismiss } from '@/components/ui/BottomSheet/useModalDismiss'
import { useJournal } from './hooks/useJournal'
import { useIdleRelease } from './hooks/useIdleRelease'
import { useNavigation } from './hooks/useNavigation'
import { trackLayers } from './hooks/journalBack'
import { usePlaces } from './hooks/usePlaces'
import { usePushEntry } from './hooks/usePushEntry'
import { useScreenExit } from './hooks/usePushSeen'
import type { ReadScreen } from './utils/screenReads'
import { hasNew } from './utils/push.utils'
import { PUSH_COPY } from './const/push.const'
import { PushReviews, ReviewBell } from './PushReviews'
import pushStyles from './Push.module.scss'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { SaveProgress } from './SaveProgress'
import { ReviewTransfer, useReviewTransfer } from './hooks/useReviewTransfer'
import { PhotoDatePrompt } from './PhotoDatePrompt'
import { Access } from './Access'
import type { Journey } from './PairJourney'
import { Legacy, ListState } from './Collection'
import { FirstVisit, HomeSummary, PairIntro } from './reports/HomeSummary'
import { locations } from './reports/summary'
import { Diary } from './days/Diary'
import { useDayNotes } from './days/hooks/useDayNotes'
import { MapView } from './MapView'
import { GrowthMoment } from './GrowthMoment'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'
import motion from '@/components/ui/BottomSheet/BottomSheet.module.scss'

const Discover = dynamic(() => import('./social/Discover').then(m=>m.Discover),{loading:()=> (entryPath()==='friends'||(typeof window!=='undefined' && location.pathname==='/app/friends'))? <PageLoading variant="friends" path="friends"/>:<DiscoverLoading/>})
const Sharing = lazy(async()=>({default:(await import('./social/Discover')).Sharing}))
const PairJourney = dynamic(() => import('./PairJourney').then(m => m.PairJourney), {loading:()=> <PageLoading variant="guide"/>})
const WardrobePage = dynamic(() => import('./WardrobePage').then(m => m.WardrobePage), {loading:()=> <PageLoading variant="wardrobe"/>})
const PetSettings = dynamic(() => import('./pet/PetChooser').then(m => m.PetChooser), {loading:()=> <Skeleton variant="action" label="캐릭터 설정 불러오는 중"/>})
const PairRoom = dynamic(() => import('./pairRoom/PairRoom').then(m => m.PairRoom), {loading:()=> <PageLoading variant="room"/>})
const DatePick = dynamic(() => import('./DatePick').then(m => m.DatePick), {loading:PickLoading})
const PairStatus = lazy(async () => ({default:(await import('./PairJourney')).PairStatus}))

interface Props { api: Api; initialRoute?: Entry }

export const Journal = (props: Props) => {
    const journal = useJournal(props.api)
    return <>
        <JournalContent {...props} journal={journal}/>
        {journal.savingForm && <SaveProgress/>}
    </>
}

const JournalContent = ({api, initialRoute = {}, journal}: Props & {journal: ReturnType<typeof useJournal>}) => {
    const {state, refresh} = journal
    const directSpace = !!(initialRoute.room || initialRoute.wardrobe)
    useEffect(() => {
        if (directSpace) return trackLayers(() => {}).dispose
    },[directSpace])
    const entry = usePushEntry(api.push, state?.ok && state.coupleId
        ? state.coupleId + ':' + state.self?.id : undefined)
    if (!state) return <JournalLoading route={initialRoute}/>
    if (state.ok && state.status === 'active' && !journal.restored) {
        if (entry.loading) return <JournalLoading route={initialRoute}/>
        if (entry.failed || entry.route === null) return <main className={styles.app}>
            <section className={styles.empty}>
                <p role="alert">{entry.failed ? PUSH_COPY.retry : PUSH_COPY.expired}</p>
                {entry.failed && <Button variant="neutral" onClick={entry.retry}>다시 시도하기</Button>}
                <Button variant="neutral" onClick={entry.dismiss}>홈으로</Button>
            </section>
        </main>
        if (initialRoute.wardrobe || initialRoute.room) {
            const back = () => {
                if (history.state?.journalWardrobe) return history.back()
                if (process.env.NODE_ENV === 'development' && location.pathname === '/dev/v2-qa') {
                    const url = new URL(location.href)
                    if (url.searchParams.has('wardrobe') && url.searchParams.has('room')) return history.back()
                    url.searchParams.delete(initialRoute.room?'room':'wardrobe')
                    return location.replace(url)
                }
                if (initialRoute.wardrobe && location.search==='?from=room' &&
                    document.referrer===location.origin+'/app/room') return history.back()
                location.replace('/app/places')
            }
            if (initialRoute.wardrobe) return <WardrobePage session={{...journal,state}} back={back}/>
            return <RoomStack session={{...journal,state}} back={back}/>
        }
        return <Workspace key={state.coupleId + ':' + state.self?.id}
            session={{...journal, state}} route={entry.route ?? initialRoute}/>
    }
    return <main className={styles.app}>
        {!state.ok ? <section className={styles.empty}>
                <ErrorState message={message(state)} variant="neutral" retry={refresh} label="다시 불러오기"/>
            </section>
            : state.status !== 'active' ? <Access session={{...journal, state}}/>
            : <section className={styles.quiet}>
                <h1>연결 끊기를 취소했어요</h1>
                <p>두 사람의 데이트 픽, 방문, 사진, 후기를 다시 볼 수 있어요.</p>
                <Button variant="dark" onClick={journal.acknowledge}>기존 기록 보기</Button>
            </section>}
    </main>
}

const Workspace = ({session, route}: { session: Session; route: Entry }) => {
    const [[screen,record,panel]]=useState(()=>entryPath().split('/'))
    const batch = route.push
    const [journey, setJourney] = useState<Journey>(() => {
        const pair = session.state.pair
        if (batch) return undefined
        if (pair?.guide === 'new') return (session.state.growth?.pet?.configured ?? pair.pet?.accepted) ? 'guide' : pair.ready ? 'pet' : 'welcome'
    })
    const {exitHint,tab,mounted,showTab,wardrobe,room,openRoom,ranking,openRanking,category,setCategory} = useNavigation(route.tab ?? 'home', !!journey)
    const [sheet,setSheet] = useState<Sheet | undefined>(() => {
        if (batch?.kind === 6) return 'couple'
        if (batch && [2, 3].includes(batch.kind) && batch.targets.length > 1) return 'pushReviews'
        if(screen==='monthly'||screen==='taste'||screen==='book'||screen==='sharing'||screen==='push')return screen
        if(screen==='add')return record==='candidate'?'candidate':'visited'
        return route.add ? 'add' : undefined
    })
    const [target,setTarget] = useState<Target | undefined>(screen==='place'?{id:record,startPanel:panel}:route.id ? {id:route.id,write:route.write,fromPush:!!batch} : undefined)
    const queue = useReviewTransfer(session,()=>{setTarget(undefined);setSheet(undefined)},id=>setTarget({id,write:true}))
    const {transfer,suggestion} = queue
    const [seen,setSeen] = useState<Progress | undefined>(session.state.growth)
    const [resetIndex,setResetIndex] = useState(0)
    const [focusId,setFocusId] = useState<string>()
    const [notice,setNotice] = useState(batch?.kind === 7 ? '현재 두 사람이 연결돼 있어요.' : '')
    const [walking,setWalk] = useState(() => {
        try { return localStorage.getItem('duribun.walk') !== 'off' } catch { return true }
    })
    const [snackFrom,setSnackFrom] = useState<{x:number;y:number}>()
    useEffect(()=>{
        if (!snackFrom) return
        const timer=window.setTimeout(()=>setSnackFrom(undefined),2350)
        return ()=>window.clearTimeout(timer)
    },[snackFrom])
    const [search,setSearch] = useState(()=>!!history.state?.journalSearch)
    useEffect(()=>{
        const restoreSearch = ({state}:PopStateEvent) => {
            if (!state?.journalDialog && !state?.journalRanking && !state?.journalWardrobe)
                setSearch(!!state?.journalSearch)
        }
        window.addEventListener('popstate',restoreSearch)
        return ()=>window.removeEventListener('popstate',restoreSearch)
    },[])
    const closeSearch = () => {
        if (history.state?.journalSearch) history.back()
        else setSearch(false)
    }
    const [due,setDue] = useState(false)
    const [mapDue,setMapDue]=useState(false)
    const dayNotes=useDayNotes(session)
    const [externalDate,setExternalDate]=useState<string|undefined>(screen==='day'?record:undefined)
    const [initialDate,setInitialDate]=useState<string|undefined>(() => {
        if (screen!=='add' || record!=='visited' || !panel || panel>dayInKorea()) return
        const parsed=new Date(panel+'T00:00:00Z')
        return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===panel ? panel : undefined
    })
    const addOnDate=(date:string)=>{
        setTarget(undefined)
        setInitialDate(date)
        setSheet('visited')
    }
    const home = mounted.includes('home')
    const atlasVisible = tab === 'map' && !wardrobe && !journey
    // The unread review bell needs visited places even when opening directly on Date Pick.
    const visits = usePlaces(session,'visited', !journey)
    const mapPlaces=useMemo(()=>locations(visits.places),[visits.places])
    const today = dayInKorea()
    const area = useMemo(()=>home ? homeArea(visits.places,today) : undefined,[home,visits.places,today])
    const needsRecord = home && !!visits.result?.ok && !area?.ids.length && !area?.target
    const loadPicks = needsRecord && !area?.sampled
    const candidates = usePlaces(session,'candidate',!journey && (mounted.includes('wish') || !!focusId ||
        (loadPicks && visits.result?.counts?.candidate !== 0)))
    const screens:ReadScreen[]=[]
    if(tab==='wish')screens.push('wish')
    const bell=sheet==='unreadReviews' || sheet==='pushReviews'
    if(bell)screens.push('bell')
    if(ranking)screens.push('ranking')
    if(target && !bell && !ranking && tab!=='wish')screens.push('detail')
    useScreenExit(session.push,screens)
    useEffect(()=>{
        if(tab==='wish' && !target && !sheet && !journey && !ranking && !wardrobe &&
            candidates.result?.ok && !document.hidden)
            session.push?.screens.expose('wish',candidates.places.map(p=>p.id),'pick')
    },[tab,target,sheet,journey,ranking,wardrobe,candidates.result,candidates.places,session.push])
    const recentRecord = needsRecord ? latestRecord(
        area?.sampled ? visits.places.filter(p=>p.live!=='loading') : visits.places,
        loadPicks ? candidates.places : [],
    ) : undefined
    const waitingForMap = !visits.result || (loadPicks && visits.result.counts?.candidate !== 0 && !candidates.result)
    const {busy,state} = session
    const progress = state.growth
    const celebration = seen && progress ? growthMoment(seen,progress) : ''
    useIdleRelease(tab==='home' && !transfer && !queue.resume && !suggestion && !wardrobe && !ranking && !journey && !sheet && !target &&
        !search && !due && !notice && !busy && !snackFrom && !celebration &&
        category==='restaurant' && !!visits.result?.ok && !visits.pending && !waitingForMap)
    // Seed from the authorized snapshot. Keep the old baseline until every sheet
    // above the journal closes, including the optional review after a visit.
    useEffect(() => {
        if (!progress || celebration || (seen && seen.xp >= progress.xp)) return
        const frame = requestAnimationFrame(() => setSeen(progress))
        return () => cancelAnimationFrame(frame)
    },[progress,seen,celebration])
    const close = () => {setSheet(undefined);setInitialDate(undefined)}
    const show = (next:Tab,text = '') => {
        setTarget(undefined)
        close()
        setNotice(text)
        showTab(next)
    }
    const saved = (id:string) => {
        show('home')
        setTarget({id,done:true})
    }
    const onMap = (id?:string) => {
        if (!id) setResetIndex(v => v+1)
        setFocusId(id)
        show('map')
        window.requestAnimationFrame(() => window.scrollTo(0,0))
    }
    const focused = candidates.places.find(p => p.id === focusId)
    const map: MapViewProps = {
        session,places:mapPlaces,walking,onMap,snackFrom,onFed:setSnackFrom,
        onOpen:id => setTarget({id}),onVisit:id => setTarget({id,visit:true}),
        onPin:id => setTarget({id,pin:true}),onGrowth:openRoom,
        onAdd:() => setSheet('visited'),
    }
    const [addChoice,setAddChoice] = useState<'visited'|'candidate'>()
    const registration = sheet === 'add' ? addChoice :
        sheet === 'candidate' || sheet === 'visited' ? sheet : undefined
    const nav = (key:Tab, Icon:typeof Home) => {
        const fresh = session.push && hasNew(session.push.fresh, key)
        return <Button variant="neutral" aria-current={tab === key ? 'page' : undefined}
            className={fresh ? pushStyles.unread : undefined}
            onClick={() => show(key)}><Icon size={20} aria-hidden/>{copy[key]}
            {fresh && <span className={styles.sr}>{PUSH_COPY.newActivity}</span>}
        </Button>
    }
    const common = {session,open:setSheet,detail:setTarget}
    const empty=!!visits.result?.ok && !visits.places.length && !visits.pending
    const onDue=()=>{show('home');setDue(true);setSearch(false)}
    const selectDate=(date:string)=>{close();setExternalDate(date)}
    const overlay = journey==='choose' || journey==='replay'
    if (journey && !overlay && state.pair) return <main>
        <PairJourney session={session} step={journey} change={setJourney} finish={() => {
            setJourney(undefined)
        }}/>
    </main>
    return <ReviewTransfer.Provider value={queue}><SessionArtwork>
    {wardrobe && (room ? <RoomStack session={session} visits={visits} back={()=>history.back()}/>
        : <WardrobePage session={session} back={() => history.back()}/>)}
    <main className={styles.app} hidden={wardrobe} data-journal-workspace data-tab={tab}>
        {exitHint && <div role="status" className={styles.exitHint}>한 번 더 누르면 앱이 종료돼요</div>}
        {transfer && !transfer.error && <span className={styles.sr} role="status">{transfer.job.place.name} 후기 저장 중</span>}
        {transfer?.error && !target && !sheet && <aside className={styles.saveFailed} role="alert">
            <strong>{transfer.job.place.name} 후기를 저장하지 못했어요</strong>
            <span>{transfer.error}</span>
            {!!transfer.job.uploaded?.size && <span>사진 {transfer.job.uploaded.size}장은 이미 추가됐어요.</span>}
            <div>
                <Button variant="neutral" type="button" disabled={busy} onClick={queue.edit}>이어서 수정</Button>
                {!transfer.conflict && <Button variant="primary" type="button" disabled={busy}
                    onClick={()=>queue.start(transfer.job)}>다시 저장</Button>}
            </div>
        </aside>}
        {suggestion && !target && !sheet && !wardrobe && !busy && !celebration &&
            <PhotoDatePrompt session={session} place={suggestion.place} date={suggestion.date}
                pending={false} close={queue.clearSuggestion}/>}
        {ranking && <Ranking session={session} data={visits} detail={setTarget} initialCategory={category}/>}
        <div hidden={ranking}>
        <header className={styles.title}>
            <Button variant="neutral" className={styles.brand} onClick={() => show('home')}><BrandMark/>두리번</Button>
            <div>
                <Button variant="neutral" className={styles.myLink} onClick={()=>show('me')} aria-label="마이" aria-current={tab==='me'?'page':undefined}>
                    <UserRound size={19} fill="currentColor" aria-hidden/>
                </Button>
                <ReviewBell session={session} data={visits} open={() => setSheet('unreadReviews')}/>
                <Button variant="neutral" aria-label="장소 검색" aria-expanded={tab === 'home' && search} onClick={() => {
                    if (tab === 'home' && search) return closeSearch()
                    // Switching tabs already adds a history entry. Reuse it so
                    // one Back always returns to the screen that opened search.
                    if (tab !== 'home') {
                        show('home')
                        history.replaceState({...history.state,journalSearch:true},'')
                    } else history.pushState({journalTab:'home',journalRoot:false,journalSearch:true},'')
                    setSearch(true)
                    requestAnimationFrame(() => {
                        const input = document.getElementById('visit-search')
                        input?.focus({preventScroll:true})
                        input?.scrollIntoView({block:matchMedia('(max-width:719.98px)').matches ? 'start' : 'center'})
                    })
                }}><Search size={21}/></Button>
            </div>
            <PullRefresh key={tab} blocked={!!(busy||ranking||wardrobe||journey||target||sheet||transfer)}
                pending={visits.pending || (tab==='wish' && candidates.pending) || (tab==='home' && dayNotes.loading)}/>
        </header>
        {notice && !busy && !target && !sheet && <p role="status" className={styles.notice}>{notice}</p>}
        {(tab==='home'||tab==='map') && <ListState session={session} data={visits}/>}
        {mounted.includes('home') && <div hidden={tab !== 'home'}>
            {visits.result?.ok && empty && !search && !due ? <>
                <PairIntro session={session} open={setSheet} empty care={openRoom} onFed={setSnackFrom}/>
                <FirstVisit open={setSheet} hasPicks={!!candidates.places.length} picks={()=>show('wish')}/>
            </> : <section className={styles.panels}>
                <div className={styles.side}>
                    <PairIntro session={session} open={setSheet} empty={!visits.result?.ok} care={openRoom} onFed={setSnackFrom}/>
                    {waitingForMap && <Skeleton variant="cover" label="홈 지도 불러오는 중"/>}
                    {visits.result?.ok && !waitingForMap && !empty &&
                        <MapView {...map} home homeArea={area} active={tab==='home' && !ranking && !wardrobe && !journey && !search && !sheet && !target} recentRecord={recentRecord}/>}
                    {(!visits.result || visits.result.ok) && <HomeSummary loading={!visits.result} rows={visits.places} open={setSheet}/>}
                </div>
                <div className={styles.feed}>
                    <Diary {...common} data={visits} dayNotes={dayNotes} search={search && tab==='home'} closeSearch={closeSearch}
                        due={due} setDue={setDue} addOnDate={addOnDate} editDate={panel==='edit'?record:undefined} externalDate={externalDate} clearDate={()=>setExternalDate(undefined)}/>
                </div>
            </section>}
        </div>}
        {mounted.includes('wish') && <div hidden={tab !== 'wish'}>
            <DatePick {...common} memories={visits.places} visible={tab==='wish' && !wardrobe && !ranking && !target && !sheet} data={candidates} saved={saved} batch={batch}/>
        </div>}
        {mounted.includes('discover') && <div hidden={tab!=='discover'}>
            <Discover session={session} initialFriends={screen==='friends'} active={tab==='discover' && !wardrobe && !ranking && !sheet && !target}/>
        </div>}
        {mounted.includes('map') && (!visits.result || visits.result.ok) && <div hidden={tab !== 'map'}>
            <MapView {...map} feed={{...common,data:visits,dayNotes,addOnDate,due:mapDue,setDue:setMapDue}}
                loading={!visits.result} active={atlasVisible && !ranking && !sheet && !target} places={focused ? [...mapPlaces,focused] : mapPlaces} focusId={focusId} resetIndex={resetIndex}/>
        </div>}
        {tab === 'me' && <Account room={openRoom} replay={() => setJourney('replay')} session={session} sheet={sheet} open={setSheet} data={visits}/>}
        <nav aria-label="주 메뉴" className={styles.nav}>
            <div>
                {nav('home',Home)}{nav('wish',Heart)}{nav('discover',Compass)}{nav('map',Map)}
            </div>
            <Button variant="neutral" className={styles.add} onClick={() => { setAddChoice(undefined); setSheet(tab==='wish'?'candidate':'add') }} aria-label={copy.add}>
                <Plus size={21} aria-hidden/>추가
            </Button>
        </nav>
        </div>
        {(sheet==='monthly' || sheet==='taste') &&
            <ReportPage kind={sheet} loading={!visits.result} failed={!!visits.result && !visits.result.ok} rows={visits.places} session={session}
            notes={dayNotes.notes} close={close} onDate={selectDate} onDue={onDue} onDetail={id=>setTarget({id})}
            rank={()=>{close();setCategory('restaurant');openRanking()}}/>}
        {(sheet==='sharing' || sheet==='sharedPosts') && <Suspense fallback={<BottomSheet pagePath={sheet==='sharing'?'/app/journal/sharing':undefined} title={sheet==='sharing'?'추천 공유 설정':'우리가 공유한 후기'} close={close}><PendingBody variant={sheet==='sharing'?'sharing':'deck'}/></BottomSheet>}>
            <Sharing session={session} close={close} sharedList={sheet==='sharedPosts'}/>
        </Suspense>}
        {sheet==='couple' && <Suspense fallback={<BottomSheet title="커플 정보" close={close}><Skeleton variant="couple"/></BottomSheet>}>
            <PairStatus session={session} close={close} choose={() => setJourney('choose')}/></Suspense>}
        {(sheet === 'unreadReviews' || sheet === 'pushReviews') &&
            <PushReviews session={session} data={visits} batch={sheet === 'pushReviews' ? batch : undefined} close={close} detail={setTarget}/>}
        {(sheet === 'settings' || sheet === 'legend' || sheet === 'book') &&
        <Notebook session={session} sheet={sheet} open={setSheet} places={visits.places} walking={walking}
            onMap={onMap} setWalking={next => {
                setWalk(next)
                try { localStorage.setItem('duribun.walk',next ? 'on':'off') }
                catch { setNotice('설정은 이번 방문에만 적용돼요.') }
            }} onDue={onDue}/>}
        {sheet === 'add' && !addChoice && <BottomSheet placement="bottom" title="어디에 남길까요?" close={close}>
            <AddPlaceMenu choose={setAddChoice}/>
        </BottomSheet>}
        {registration &&
            <Register session={session} initialDate={initialDate} initial={registration} steps={sheet === 'add' ? 2 : 1}
                close={close} previous={sheet === 'add' ? () => setAddChoice(undefined) : close} detail={setTarget} saved={record => {
                if (record.kind === 'visited') saved(record.id)
                else show('wish','데이트 픽에 저장했어요.')
            }}/>}
        {sheet === 'legacy' && <BottomSheet title={copy.legacy} close={close} busy={busy}>
            <Legacy session={session} detail={setTarget}/>
        </BottomSheet>}
        {target && <PlacePage notes={dayNotes.notes} key={target.id + (target.done ? ':saved' : ':detail')} target={target}
            visits={visits.places} candidates={candidates.places} session={session} onSameDay={addOnDate}
            close={()=>setTarget(undefined)} show={show} saved={saved} onMap={onMap}/>}
        {!wardrobe && !ranking && !snackFrom && !transfer && celebration && seen && progress && !target && !sheet && !busy && <GrowthMoment state={state} previous={seen.xp}
            title={celebration} close={() => setSeen(progress)}/>}
    </main>
    {overlay && state.pair && <JourneyLayer session={session} step={journey}
        close={()=>setJourney(undefined)} finish={()=>{
            setJourney(undefined)
            if(journey==='replay')show('home')
        }}/>}
    </SessionArtwork></ReviewTransfer.Provider>
}

// A native dialog participates in the same Back stack as the other room layers.
// Keep both scene and peer channel alive underneath the changing room.
function RoomStack({session,back,visits}:{session:Session;back:()=>void;visits?:ReturnType<typeof usePlaces>}) {
    const [book,setBook]=useState(false)
    const [configuring,configure]=useState(false)
    const closeSettings=()=>configure(false)
    const direct=usePlaces(session,'visited',book&&!visits)
    const [dressing,setDressing]=useState(false)
    return <>
        <PairRoom session={session} back={back} suspended={dressing||book||configuring} configure={()=>configure(true)} wardrobe={()=>setDressing(true)} notebook={()=>setBook(true)}/>
        {configuring && <BottomSheet title="이름과 모습" busy={session.busy} close={closeSettings}>
            <PetSettings compact session={session} onContinue={closeSettings}/>
        </BottomSheet>}
        {book && <Notebook inRoom sheet="book" session={session} places={(visits??direct).places}
            walking={false} open={()=>setBook(false)} onDue={()=>setBook(false)} setWalking={()=>{}} onMap={()=>{}}/>}
        {dressing && <ChangingRoom session={session} close={()=>setDressing(false)}/>}
    </>
}

const ChangingRoom = ({session,close}:{session:Session;close:()=>void}) => {
    const {ref,dismiss,onClick,onPointerDown,handle}=useModalDismiss(close,session.busy)
    return <dialog ref={ref} className={styles.changingRoom+' '+motion.dialog}
        aria-label={petName(session.state)+'의 옷장'} onPointerDown={onPointerDown} onClick={onClick}
        onCancel={event=>{event.preventDefault();event.stopPropagation();dismiss()}}>
        <span aria-hidden className={motion.handle} data-busy={session.busy||undefined} {...handle}/>
        <WardrobePage session={session} back={dismiss}/>
    </dialog>
}

// Optional journeys keep their launching tab or sheet mounted. Native Back,
// Escape and the visible previous button all remove exactly one layer.
function JourneyLayer({session,step,close,finish}:{
    session:Session; step:'choose'|'replay'; close:()=>void; finish:()=>void
}) {
    const [map,setMap]=useState(false)
    const {ref}=useModalDismiss(close,session.busy)
    return <dialog className={styles.journeyLayer} ref={ref} data-back-steps={map?2:1}
        aria-label={step==='choose'?'두리 이름과 모습':'사용 가이드'}
        onCancel={event=>{
            event.preventDefault()
            event.stopPropagation()
            if(!session.busy) {
                if(map)setMap(false)
                else close()
            }
        }}>
        <PairJourney session={session} step={step} change={close} finish={finish} replayMap={{map,setMap}}/>
    </dialog>
}
