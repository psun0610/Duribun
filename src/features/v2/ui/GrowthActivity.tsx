import { Check, ChevronDown, Cookie, Footprints, IceCreamBowl, MapPinPlus, MessagesSquare, Volleyball } from 'lucide-react'

import type { GrowthActivityProps } from './types/wardrobe.types'
import { TRIAL_SNACK_COPY } from './const/careRoom.const'
import s from './GrowthActivity.module.scss'

const RewardRules = ({hasTrial}:Pick<GrowthActivityProps,'hasTrial'>) => {
    return <details className={s.rules} onToggle={event=>{
        const panel = event.currentTarget
        if (panel.open) panel.scrollIntoView({
            block:'nearest',
            behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        })
    }}>
        <summary>활동 기준<ChevronDown size={17} aria-hidden/></summary>
        <dl>
            <dt>방문</dt>
            <dd>이번 주 첫 방문을 기록하면 완료돼요. 추가 방문도 주 3회까지 경험치에 반영돼요.</dd>
            <dt>후기</dt>
            <dd>같은 방문 기록에 둘 다 후기를 남기면 완료돼요.</dd>
            <dt>간식</dt>
            <dd>각자 하루 한 번 쿠키를 줄 수 있어요. 두 마리 모두 먹으면 우유도 줄 수 있어요. {hasTrial ? TRIAL_SNACK_COPY.rules : '특별 간식은 준비 중이에요.'}</dd>
            <dt>공놀이</dt>
            <dd>방이나 야외에서 10콤보를 달성하면 참여한 두리마다 하루 한 번 보상을 받아요.</dd>
            <dt>보너스</dt>
            <dd>매주 방문하면 연속 보너스를, 한 주 이상 쉬고 돌아오면 복귀 보너스를 받아요. 이번 주에 다녀온 날짜를 입력해 주세요.</dd>
        </dl>
    </details>
}

export const GrowthActivity = ({growth,hasTrial}:GrowthActivityProps) => {
    const {weekly,care} = growth
    const tasks = [
        {label:'방문 기록하기', Icon:Footprints, done:weekly.visits>0},
        {label:'새 장소 등록하기', Icon:MapPinPlus, done:weekly.registered},
        {label:'둘 다 후기 남기기', Icon:MessagesSquare, done:weekly.reviewed},
    ]
    const daily = care ? [
        {label:'쿠키 주기', Icon:Cookie, done:!!care.day.shared?.cookie || care.day.events.some(event=>event.kind==='cookie' && event.actor===care.actor)},
        ...(hasTrial ? [] : [{label:'특별 간식 주기', Icon:IceCreamBowl, done:care.day.special[care.actor] ?? false}]),
        {label:'공놀이 10콤보', Icon:Volleyball, done:!!care.day.shared?.catch || care.day.events.some(event=>event.kind==='catch' && event.actor===care.actor)},
    ] : []
    const rows = (list:typeof tasks) => list.map(({label,Icon,done})=><li key={label}>
        <Icon size={19} aria-hidden/>
        <span>{label}</span>
        {done ? <strong><Check size={16} strokeWidth={3} aria-hidden/>완료</strong>
            : <span className={s.status}>미완료</span>}
    </li>)
    return <section className={s.activity} aria-label="활동 완료 여부">
        <h3 className={s.title}>이번 주</h3>
        <ul className={s.tasks} aria-label="이번 주 활동">{rows(tasks)}</ul>
        {daily.length>0 && <>
            <h3 className={s.title}>오늘</h3>
            <ul className={s.tasks} aria-label="오늘 활동">{rows(daily)}</ul>
        </>}
        <RewardRules hasTrial={hasTrial}/>
    </section>
}
