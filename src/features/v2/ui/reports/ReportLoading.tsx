import { Skeleton } from '@/components/ui/Skeleton'
import s from './Reports.module.scss'

export function ReportLoading({kind}:{kind:'monthly'|'taste'}) {
    const month=kind==='monthly'
    return <>
        {month && <div className={s.monthPicker}><Skeleton/><Skeleton/><Skeleton/></div>}
        <div className={s.paper+' '+s.pending} data-taste={!month||undefined} role="status" aria-label="리포트 불러오는 중">
            <div className={s.hero}>
                <Skeleton/><Skeleton/><Skeleton/>
                {month && <div className={s.counts}><Skeleton/><Skeleton/></div>}
                <Skeleton className={s.paperPet}/>
            </div>
            <p><Skeleton/></p>
        </div>
    </>
}
