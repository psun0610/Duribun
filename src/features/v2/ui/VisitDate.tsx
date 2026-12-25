import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { dayInKorea, formatDay } from './utils/journal.utils'
import styles from './Journal.module.scss'

// 빈 문자열은 날짜 입력 대기, null은 명시적인 날짜 모름이다.
export const VisitDate = ({ value, change }: {
    value: string | null
    change: (value:string | null) => void
}) => {
    const today = dayInKorea()
    const [mode, setMode] = useState(value === null ? 2 : value === today ? 0 : 1)
    return <div role="group" aria-label="다녀온 날" className={styles.stack}>
        <h3>다녀온 날</h3>
        <div className={styles.switches}>
            {['오늘', '다른 날', '날짜 모름'].map((label, i) =>
                <button key={label} type="button" aria-pressed={mode === i} onClick={() => {
                    setMode(i)
                    change(i === 0 ? today : i === 1 ? value ?? '' : null)
                }}>{label}</button>)}
        </div>
        {mode === 1 ? <input aria-label="방문 날짜" required type="date" max={today}
            value={value ?? ''} onChange={event => change(event.target.value)}/>
            : mode === 0 && <small><CalendarDays size={15}/> {formatDay(today)}</small>}
    </div>
}
