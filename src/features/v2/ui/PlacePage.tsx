import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { SkeletonImage } from './SkeletonImage'
import { photoUrl, type Place } from '../types'
import type { Session, Tab, Target } from './types/ui.types'
import { categories } from './const/journal.const'
import { useQuery } from './hooks/useJournal'
import { placeLoading, PendingBody } from './PageLoading'
import { PlacePhoto } from './PlaceCard'
import { PlaceScene } from './days/DayScene'
import { Skeleton } from './Skeleton'
import { formatDay, message } from './utils/journal.utils'
import v from './Visits.module.scss'
import s from './Memory.module.scss'
import w from './Writer.module.scss'

export interface DetailProps {
    session:Session;target:Target;close:()=>void;show:(tab:Tab,text?:string)=>void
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
        {place.kind==='visited' && <span>{formatDay(place.date)}{place.visitTime && ' '+place.visitTime}</span>}
        <span>{categories[place.category]} {place.region}</span>
    </div>
}

export function PlacePage({visits,candidates,...props}:DetailProps & {visits:Place[];candidates:Place[]}) {
    const {session,target,close}=props
    const [selected,select]=useState(target.id)
    const current=selected===target.id?target:{id:selected}
    const {result,pending}=useQuery(session,'detail',{id:selected})
    const loading=placeLoading(current)
    const place=result?.ok ? result.place : undefined
    const preview=place ?? visits.find(p=>p.id===selected) ?? candidates.find(p=>p.id===selected)
    const failed=!!result && !place
    const detail=loading.variant==='detail'
    const writing=loading.variant==='writer'
    const placeholder=<BottomSheet pagePath={loading.pagePath} title={loading.title} close={close}
        heading={detail && !failed ? preview?.name : undefined} className={detail?v.detail:undefined}>
        {failed ? <>
            <p role="alert">{message(result)}</p>
            <Button variant="neutral" onClick={session.refresh}>다시 불러오기</Button>
        </> : preview && detail ? <div className={v.place}>
            <div className={v.meta}><PlaceMeta place={preview}/></div>
            {!preview.thumbnail && preview.kind==='visited' && <PlaceScene place={preview} session={session}/>}
            {preview.thumbnail && <div className={s.hero}>
                <span className={s.track}><span><SkeletonImage src={(session.api.photo ?? photoUrl)(preview.thumbnail)} fill unoptimized loading="eager" alt=""/></span></span>
            </div>}
            <Skeleton variant="recordBody" label="장소 기록 불러오는 중"/>
        </div> : preview && writing ? <>
            <div className={w.heading}>
                <PlacePhoto session={session} place={preview}/>
                <div><small>{formatDay(preview.date)} {categories[preview.category]}</small><strong>{preview.name} 어땠어요?</strong></div>
            </div>
            <PendingBody variant="reviewFields"/>
        </> : <PendingBody variant={loading.variant}/>}
    </BottomSheet>
    return <Suspense fallback={placeholder}>
        <Record fallback={placeholder} record={place ? {
            ...props, select, target:current, place, pending, tags:result?.tags??[]
        } : null}/>
    </Suspense>
}
