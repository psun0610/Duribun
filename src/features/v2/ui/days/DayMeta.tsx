import { CalendarDays, MapPin } from 'lucide-react'
import { Skeleton } from '@/components/ui/Skeleton'
import { dayInKorea } from '../utils/journal.utils'
import { dayLabel } from './utils/day.utils'
import v from '../Visits.module.scss'
import s from './Details.module.scss'

export function DayHeadingLoading() {
    return <Skeleton className={s.headingLoading}/>
}

export function DayMeta({date,count}:{date?:string;count?:number}) {
    return <div className={v.visitMeta+' '+s.dateMeta}>
        <div><CalendarDays size={15} aria-hidden/>
            {date===undefined ? <Skeleton className={s.metaLoading}/> :
                <time dateTime={date||undefined}>{dayLabel(date,dayInKorea())}</time>}
        </div>
        <div><MapPin size={15} aria-hidden/>
            {count===undefined ? <Skeleton className={s.metaLoading}/> : '다녀온 곳 '+count+'곳'}
        </div>
    </div>
}
