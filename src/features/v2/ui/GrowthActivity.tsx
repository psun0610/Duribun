import type { GrowthActivityProps } from './types/wardrobe.types'
import { activities } from './pet/const/rewards.const'
import s from './GrowthActivity.module.scss'

export const GrowthActivity = ({growth}:GrowthActivityProps) => {
    const {weekly,recent} = growth
    return <details className={s.history}>
        <summary>경험치 모으기</summary>
        <div className={s.rows}>
            <b>이번 주</b><small>월요일 시작</small>
            <span>방문 보상</span><span>{weekly.visits} / 3회</span>
            <span>새 장소 등록</span><span>{weekly.registered ? '완료' : '아직'}</span>
            <span>둘이 쓴 후기</span><span>{weekly.reviewed ? '완료' : '아직'}</span>
            <span>지도 간식</span><span>{weekly.snacked ? '완료' : '아직'}</span>
        </div>
        <p>보상을 다 받아도 방문은 계속 기록할 수 있어요. 같은 날 같은 장소는 한 번만 세요.</p>
        <p>매주 만나면 연속 방문 보너스를 받아요. 한 주 이상 쉬면 다음 방문 때 복귀 보너스를 받아요.</p>
        {!!recent.length && <>
            <h3>최근 성장 기록</h3>
            <ul>{recent.map(({kind,week},i)=>
                <li key={week+kind+i}><span>{activities[kind] ?? '경험치'}</span>
                    <small>{week.replaceAll('-','. ')} 주간</small>
                </li>)}</ul>
        </>}
    </details>
}
