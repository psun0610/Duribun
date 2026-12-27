import { useRef } from 'react'
import { BookHeart, Hand, Moon, Sun, Volleyball } from 'lucide-react'

import { Modal } from './Modal'
import { SnackTable } from './SnackTable'
import { FoodIcon } from './pet/FoodIcon'
import type { TreatShelfProps } from './types/careRoom.types'
import { CARE_LABELS, WEEKLY_TREATS } from './const/careRoom.const'
import { careDate, dailyLogs } from './utils/careRoom.utils'
import { useFeedDrag } from './hooks/useFeedDrag'
import s from './TreatShelf.module.scss'

const History = ({care,names}:Pick<TreatShelfProps,'care'|'names'>) => {
    const {day,date}=care
    const {index,food,title,label}=careDate(date)
    const logs=dailyLogs(day)
    return <div className={s.history}>
        <h3>{title}</h3>
        {!logs.length && <p>오늘은 아직 돌봄 기록이 없어요.</p>}
        {logs.map(({actor,kind})=>{
            const text=kind==='special' ? label+' 주기' : Object.hasOwn(CARE_LABELS,kind)
                ? CARE_LABELS[kind as keyof typeof CARE_LABELS] : null
            if (!text) return null
            return <div key={actor+kind}>
                {kind==='cookie'||kind==='milk'||kind==='special' ?
                    <span className={s.snack}><FoodIcon food={kind==='special'?food:kind}/></span> :
                    kind==='play'||kind==='catch' ? <Volleyball size={22} aria-hidden/> :
                    kind==='sleep' ? <Moon size={22} aria-hidden/> :
                    kind==='wake' ? <Sun size={22} aria-hidden/> : <Hand size={22} aria-hidden/>}
                <strong>{names[actor]}</strong><span>{text}</span>
            </div>
        })}
        {day.cookie!==null && !day.milk && <p>우유는 {names[1-day.cookie]} 차례예요.</p>}
        {day.cookie===null && <p>쿠키는 둘이 하루 한 번, 우유는 쿠키를 주지 않은 사람이 챙길 수 있어요.</p>}
        <section className={s.week}>
            <h3>이번 주 특별 간식 <span>준비 중</span></h3>
            <ol>{WEEKLY_TREATS.map(([weekday,id,foodName],i)=>
                <li key={id} aria-label={weekday+'요일 '+foodName} aria-current={index===i?'date':undefined}>
                    <span className={s.snack}><FoodIcon food={id}/></span>
                    <span>{index===i?'오늘':weekday}</span>
                </li>)}</ol>
        </section>
    </div>
}

export const TreatShelf = ({care,asleep,blocked,name,names,buddy,onFeed,onHistory,historyOpen,close}:TreatShelfProps) => {
    const free=useRef<HTMLButtonElement>(null)
    const kind=care.kind
    const drag=useFeedDrag(buddy,kind,blocked || !kind || historyOpen,origin=>{
        const source=free.current
        if (!source || !kind || blocked) return
        const rect=(source.querySelector('svg') ?? source).getBoundingClientRect()
        onFeed(kind,origin ?? {x:rect.left+rect.width/2,y:rect.top+rect.height/2})
    })
    return <section className={s.shelf} aria-label="오늘의 간식">
        <button type="button" className={s.historyButton} onClick={onHistory}>
            <BookHeart size={18} aria-hidden/>돌봄 기록
        </button>
        <div className={s.table} aria-busy={blocked}>
            <SnackTable/>
            {kind && <button ref={free} key={kind} type="button" className={s.free}
                aria-label={(kind==='milk'?'우유':'쿠키')+' 무료로 주기'+(asleep?' 깨워서 주기':'')}
                title={name+'에게 끌어서 줄 수도 있어요.'} disabled={blocked} {...drag}>
                <span className={s.snack}><FoodIcon food={kind}/></span>
                {asleep ? <small>깨워서 주기</small> : kind==='milk' && <small>무료</small>}
            </button>}
        </div>
        {historyOpen && <Modal title="돌봄 기록" className={s.dialog} close={close}>
            <History care={care} names={names}/>
        </Modal>}
    </section>
}
