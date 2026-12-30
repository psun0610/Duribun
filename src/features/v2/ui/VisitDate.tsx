import { type VisitDateTimeProps, type VisitDateProps, type VisitTimeProps } from './types/visitDate.types'
import { Checkbox, Input } from '@/components/ui/Field'
import { useState } from 'react'
import { dayInKorea } from './utils/journal.utils'
import styles from './Register.module.scss'

// An empty date is incomplete. Only checking "날짜 모름" saves null.
export const VisitDate = ({ value, change, restore }:VisitDateProps) => {
    const today = dayInKorea()
    const [previous, setPrevious] = useState(value || restore || today)
    return <div className={styles.visitDate} role="group" aria-label="다녀온 날">
        <label>다녀온 날<Input type="date" max={today} aria-label="방문 날짜" required disabled={value===null}
            value={value ?? ''} onChange={event => change(event.target.value)}/></label>
        <label><Checkbox checked={value===null} onChange={event => {
            if (event.target.checked) {
                setPrevious(value && value<=today ? value : today)
                change(null)
            } else change(previous)
        }}/>날짜 모름</label>
    </div>
}

export function VisitTime({time, change, disabled, label='시간'}:VisitTimeProps) {
    return <label>{label}<Input type="time" disabled={disabled} value={disabled?'':time}
        onChange={event=>change(event.target.value)}/></label>
}

export function VisitDateTime({time, onTime, label, ...date}:VisitDateTimeProps) {
    return <>
        <VisitDate {...date}/>
        {date.value && <VisitTime time={time} change={onTime} label={label}/>}
    </>
}
