import { lazy, Suspense, useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PendingBody } from '../PageLoading'
import type { ReportProps } from './Reports'
import s from './Reports.module.scss'

const Reports = lazy(async()=>({default:(await import('./Reports')).Reports}))

export function ReportPage({loading,failed,...props}:ReportProps & {loading:boolean;failed:boolean}){
    const [busy,setBusy]=useState(false)
    return <BottomSheet pagePath={'/app/journal/'+props.kind} title={props.kind==='monthly'?'월간 리포트':'우리 취향'} back="홈으로" busy={busy}
        close={props.close} className={s.sheet}>
        {failed ? <p role="alert">기록을 불러오지 못했어요.</p> : loading ? <PendingBody variant={props.kind}/> :
        <Suspense fallback={<PendingBody variant={props.kind}/>}>
            <Reports {...props} setBusy={setBusy} busy={busy}/>
        </Suspense>}
    </BottomSheet>
}
