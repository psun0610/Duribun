import s from './Quote.module.scss'

function Quote() {
    return <svg aria-hidden="true" width="14" height="12" viewBox="0 0 20 16" focusable="false">
        <path d="M8.7 1.8C6.4 3.4 5 5 4.7 7.2C7.3 6.7 9 8.4 8.5 10.9C8.1 13.2 5.9 14.6 3.5 13.8C.9 12.9.3 10.4 1.1 7.4C2 4 4.9 1.5 8 .6C8.8.3 9.4 1.2 8.7 1.8Z"/>
        <path d="M18.9 3.1C16.7 4.6 15.3 6.5 15 8.2C17.6 7.9 19.1 9.8 18.4 12.2C17.8 14.6 15.4 15.8 13.2 14.8C10.3 13.5 10.6 10.2 11.6 7.9C12.8 4.9 15.4 2.9 18.2 1.8C19.1 1.5 19.7 2.6 18.9 3.1Z"/>
    </svg>
}

export function DayQuote({children}:{children:string}) {
    const line=children.trim().replace(/^(?:“([\s\S]+)”|"([\s\S]+)")$/,'$1$2')
    return <span className={s.line}>
        <Quote/>
        <span><span className={s.marker}>{line}</span></span>
        <Quote/>
    </span>
}
