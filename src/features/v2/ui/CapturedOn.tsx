import s from './Memory.module.scss'

export const CapturedOn=({date}:{date?:string|null})=>date
    ? <time className={s.captured} dateTime={date}>{date.split('-').map(Number).join('. ')}. 촬영</time>
    : null
