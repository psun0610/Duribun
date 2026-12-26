import { Check, ChevronDown, Cookie, Footprints, MapPinPlus, MessagesSquare } from 'lucide-react'

import type { GrowthActivityProps } from './types/wardrobe.types'
import { activities } from './pet/const/rewards.const'
import { activityWeek, groupActivity } from './utils/activity.utils'
import s from './GrowthActivity.module.scss'

function RewardRules() {
    return <details className={s.rules} onToggle={event=>{
        const panel = event.currentTarget
        if (panel.open) panel.scrollIntoView({
            block:'nearest',
            behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        })
    }}>
        <summary>보상 기준<ChevronDown size={17} aria-hidden/></summary>
        <dl>
            <dt>방문</dt>
            <dd>같은 날 같은 장소는 한 번만 세요. 주 3회 보상을 다 받아도 계속 기록할 수 있어요.</dd>
            <dt>후기</dt>
            <dd>같은 방문 기록에 두 사람이 각각 후기를 쓰면 받아요.</dd>
            <dt>간식</dt>
            <dd>첫 방문 후 매주 월~금 중 하루에 홈 화면에 간식이 생겨요. 일요일까지 줄 수 있어요.</dd>
            <dt>보너스</dt>
            <dd>매주 방문하면 연속 보너스를, 한 주 이상 쉬고 돌아오면 복귀 보너스를 받아요. 이번 주 방문일을 입력한 기록만 해당돼요.</dd>
        </dl>
    </details>
}

export function GrowthActivity({growth}:GrowthActivityProps) {
    const {weekly,recent,cherry,snack} = growth
    const weeks = groupActivity(recent)
    const tasks = [
        {label:'새 장소 등록하기', Icon:MapPinPlus, done:weekly.registered, status:'1회 남음'},
        {label:'둘 다 후기 남기기', Icon:MessagesSquare, done:weekly.reviewed, status:'1회 남음'},
        {label:'홈에서 간식 주기', Icon:Cookie, done:weekly.snacked,
            status:snack ? '지금 가능' : cherry ? '준비 중' : '첫 방문 후'},
    ]
    return <details className={s.history}>
        <summary>경험치 모으기</summary>
        <section className={s.activity} aria-label="주간 성장 활동">
            <div className={s.title}>
                <h3>이번 주</h3>
                <small>매주 월요일 시작</small>
            </div>
            <ul className={s.tasks} aria-label="이번 주 활동">
                <li>
                    <Footprints size={19} aria-hidden/>
                    <span>방문 기록하기</span>
                    <span className={s.count}>
                        <span className={s.segments} aria-hidden>
                            {[1,2,3].map(n=><i key={n} data-earned={weekly.visits>=n}/>)}
                        </span>
                        <span><b>{weekly.visits}</b> / 3회</span>
                    </span>
                </li>
                {tasks.map(({label,Icon,done,status})=><li key={label}>
                    <Icon size={19} aria-hidden/>
                    <span>{label}</span>
                    {done ? <strong><Check size={15} strokeWidth={3} aria-hidden/>완료</strong> : <span className={s.status}>{status}</span>}
                </li>)}
            </ul>
            <RewardRules/>
            {weeks.length>0 && <div className={s.recent}>
                <h3>최근 성장 기록</h3>
                <ul>{weeks.map(({week,counts})=><li key={week}>
                    <time dateTime={week}>{activityWeek(week)}</time>
                    <span>{Array.from(counts,([kind,count])=>
                        (activities[kind] ?? '경험치') + (count>1 ? ' '+count+'회' : '')).join(', ')}</span>
                </li>)}</ul>
            </div>}
        </section>
    </details>
}
