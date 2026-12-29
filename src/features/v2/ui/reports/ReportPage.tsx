import { lazy, Suspense, useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Skeleton } from '../Skeleton'
import type { ReportProps } from './Reports'
import s from './Reports.module.scss'

const Reports = lazy(async()=>({default:(await import('./Reports')).Reports}))

export function ReportPage(props:ReportProps){
    const [busy,setBusy]=useState(false)
    return <BottomSheet pagePath={'/app/journal/'+props.kind} title={props.kind==='monthly'?'월간 리포트':'우리 취향'} back="홈으로" busy={busy}
        close={props.close} className={s.sheet}>
        <Suspense fallback={<Skeleton variant={props.kind}/>}>
            <Reports {...props} setBusy={setBusy} busy={busy}/>
        </Suspense>
    </BottomSheet>
}
