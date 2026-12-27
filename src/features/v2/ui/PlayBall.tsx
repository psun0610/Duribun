import type {useRoomBall} from './hooks/useRoomBall'
import s from './PlayBall.module.scss'

export function PlayBall({rally}:{rally:ReturnType<typeof useRoomBall>}){
    const {score,landing}=rally
    return <>
        <span data-landing="true" aria-hidden ref={landing} className={s.landing}/>
        <span data-combo={score.count} aria-live="polite" className={s.counter}>
            {score.count>0&&<strong key={score.key}>{score.count} 콤보</strong>}
            {score.paid&&<small>오늘 완료</small>}
        </span>
    </>
}
