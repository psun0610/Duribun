import { CalendarDays, MapPin } from 'lucide-react'
import { venueKey } from './utils/venueScores'
import { VenueHeading } from './VenueRating'
import { DetailHeading, DetailLoading } from './DetailLoading'
import { Skeleton as Bone } from '@/components/ui/Skeleton'
import { useResolvedPicture } from './utils/SessionArtwork'
import { PlaceSummary } from './PlaceSummary'
import { ErrorState } from '@/components/ui'
import { lazy, Suspense, useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { SkeletonImage } from './SkeletonImage'
import { photoUrl, type Place } from '../types'
import type { Session, Tab, Target } from './types/ui.types'
import { categories } from './const/journal.const'
import { useQuery } from './hooks/useJournal'
import { placeLoading, PendingBody } from './PageLoading'
import { PlaceScene } from './days/DayScene'
import { Skeleton } from './Skeleton'
import { formatVisitDay, message } from './utils/journal.utils'
import v from './Visits.module.scss'
import s from './Memory.module.scss'

export interface DetailProps {
    session:Session;target:Target;close:()=>void;show:(tab:Tab,text?:string)=>void
    notes?:import('../days/days.types').Notes
    onSameDay?:(date:string)=>void
    saved:(id:string)=>void;onMap?:(id:string)=>void
}

// Start the detail request and the editor bundle together. Keep list data
// read-only until the detail response authorizes the available actions.
const Record = lazy(async () => {
    const { RecordView } = await import('./Detail')
    return {default: ({record,fallback}:{
        record:React.ComponentProps<typeof RecordView> | null
        fallback:React.ReactNode
    })=>record ? <RecordView key={record.place.id} {...record}/> : fallback}
})

export function PlaceMeta({place}:{place:Place}) {
    return <div>
        {place.kind==='visited' && <span>{formatVisitDay(place.date)}{place.date && ' '+ '일월화수목금토'[new Date(place.date+'T00:00:00Z').getUTCDay()]+'요일'}{place.visitTime && ' '+place.visitTime}</span>}
        {place.kind!=='visited' && <span>{categories[place.category]} {place.region}</span>}
    </div>
}

export function PlacePage({visits,candidates,...props}:DetailProps & {visits:Place[];candidates:Place[]}) {
    const {session,target,close}=props
    const [selected,select]=useState(target.id)
    const current=selected===target.id?target:{id:selected}
    const loading=placeLoading(current)
    const {result,pending}=useQuery(session,'detail',{id:selected,...(loading.variant==='detail'?{location:true}:{})},loading.variant==='detail' && !candidates.some(p=>p.id===selected))
    const place=result?.ok ? result.place : undefined
    useResolvedPicture(!pending && place?.id===selected ? place : undefined)
    const preview=place ?? visits.find(p=>p.id===selected) ?? candidates.find(p=>p.id===selected)
    const related=preview?.kind==='visited' ? visits.filter(p=>venueKey(p)===venueKey(preview)).sort((a,b)=>(b.date??'').localeCompare(a.date??'')) : []
    const previewPhoto=related.find(p=>p.thumbnail)?.thumbnail ?? preview?.thumbnail
    const failed=!!result && !place
    const detail=loading.variant==='detail'
    const writing=loading.variant==='writer'
    const visitLoading=detail && !failed && (!preview || preview.kind==='visited')
    const address=preview?.address
    const knownAddress=address && !['미상','장소 정보 확인 불가',preview?.region,preview?.userRegionCode].includes(address)
    const waitingName=preview?.live==='loading' && !preview.userPlaceName
    const placeholder=<BottomSheet pagePath={loading.pagePath} title={loading.title} close={close}
        fullMobile={visitLoading}
        headerAction={visitLoading ? <Bone className={v.loadingMenu}/> : undefined}
        heading={visitLoading ? preview && !waitingName
            ? <VenueHeading name={preview.userPlaceName || preview.name} category={categories[preview.category]}/>
            : <DetailHeading/> : detail && !failed ? preview?.name : undefined} className={detail?v.detail:undefined}>
        {failed ? <>
            <ErrorState message={message(result)} variant="neutral" retry={session.refresh} label="다시 불러오기"/>
        </> : visitLoading ? <DetailLoading photos={related.reduce((n,p)=>n+(p.photos?.length || (p.thumbnail?1:0)),0) || preview?.photos?.length || (previewPhoto ? 1 : 0)}
            hasAverage={preview ? visits.some(row=>venueKey(row)===venueKey(preview)&&row.average!=null) : undefined}
            recentPhotos={related[0]?.photos?.length}
            mine={related[0]?.myRated??preview?.myRated}
            caption={preview?.date ? props.notes?.[preview.date]?.title : undefined}
            address={knownAddress ? <div><MapPin size={15} aria-hidden/><span>{address}</span></div> : undefined}
            date={preview ? <div><CalendarDays size={15} aria-hidden/><PlaceMeta place={preview}/></div> : undefined}
            media={preview ? previewPhoto ? <div className={s.hero}>
                <span className={s.track}><span><SkeletonImage src={(session.api.photo ?? photoUrl)(previewPhoto)} fill unoptimized loading="eager" alt=""/></span></span>
            </div> : <PlaceScene items={[preview]} session={session}/> : undefined}/>
        : preview && detail ? <div className={v.place}>
            <div className={v.meta}><PlaceMeta place={preview}/></div>
            {preview.thumbnail && <div className={s.hero}>
                <span className={s.track}><span><SkeletonImage src={(session.api.photo ?? photoUrl)(preview.thumbnail)} fill unoptimized loading="eager" alt=""/></span></span>
            </div>}
            <Skeleton variant="recordBody" label="장소 기록 불러오는 중"/>
        </div> : preview && writing ? <>
            <PlaceSummary variant="review" place={preview} session={session}/>
            <PendingBody variant="reviewFields"/>
        </> : <PendingBody variant={loading.variant}/>}
    </BottomSheet>
    return <Suspense fallback={placeholder}>
        <Record fallback={placeholder} record={place ? {
            ...props, select, target:current, place, pending, tags:result?.tags??[]
        } : null}/>
    </Suspense>
}
