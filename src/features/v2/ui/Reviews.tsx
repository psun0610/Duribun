import { Star } from 'lucide-react'
import { useState } from 'react'

import type { Place, Review, Tag } from '../types'
import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { Modal } from './Modal'
import { Writer } from './Writer'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    place: Place
    tags: Tag[]
    waiting: boolean
    write: boolean
    setWrite: (value:boolean) => void
    next: () => void
}

export const Reviews = ({session, place, tags, waiting, write, setWrite, next}:Props) => {
    const [confirm, setConfirm] = useState(false)
    const [error, setError] = useState('')
    const {myReview:mine, partnerReview:other} = place
    const open = !!(place.myRated && place.partnerRated && mine && other)
    const remove = async () => {
        const response = await session.save('deleteReview', {id:place.id, version:place.version})
        if (response.ok) setConfirm(false)
        else setError(message(response))
    }
    const card = (name:string, review:Review) => <article className={styles.score}>
        <h3>{name}{review.edited && <small> · 수정됨</small>}</h3>
        {review.incomplete ? <p>저장이 끝나지 않은 기록이에요. 확인 전에는 평균에 넣지 않아요.</p>
            : <strong><Star aria-label="별점" fill="currentColor" size={21}/> {review.rating.toFixed(1)}</strong>}
        <small>{tags.filter(tag => review.tagIds.includes(tag.id)).map(tag => tag.label).join(' · ')}</small>
        {review.comment && <p>{review.comment}</p>}
        {!!review.metrics?.length && <details>
            <summary>과거 평가</summary>
            <p>예전에는 항목별 점수의 평균으로 계산했어요.</p>
            {review.metrics.map(item => <p key={item.label}>{item.label} {item.score}</p>)}
        </details>}
    </article>
    return <section className={styles.stack}>
        <h2>{open ? '두 사람의 평가' : place.myRated ? '상대가 별점을 남기면 열려요'
            : place.partnerRated ? '상대가 기다리고 있어요' : '이 장소는 어땠나요?'}</h2>
        {mine && <div className={styles.scores}>
            {card('나', mine)}
            {open && other && card(session.state.partner?.displayName ?? '상대', other)}
        </div>}
        {open ? <>
            <div className={styles.row}><h3>둘의 평균</h3><b><Star aria-label="별점" fill="currentColor" size={15}/> {place.average?.toFixed(1)}</b></div>
            {!!place.commonTags?.length && <p>공통 태그 · {place.commonTags.join(' · ')}</p>}
            <button onClick={next} className={styles.primary}>다른 가볼 곳 보기</button>
        </> : !place.myRated && <p>{copy.review}</p>}
        {mine?.legacy && <p>새 별점으로 바꾸면 이전 세부 점수는 과거 평가로 남아요. 이미 본 내용은 되돌릴 수 없어요.</p>}
        <button className={place.myRated ? undefined : styles.primary} onClick={() => setWrite(true)} disabled={waiting}>
            {place.myRated ? '내 평가 수정하기' : '별점 남기기'}</button>
        {mine && <button disabled={waiting} onClick={() => setConfirm(true)}>내 평가 삭제하기</button>}
        {write && <Writer place={place} tags={tags} session={session} close={() => setWrite(false)}/>}
        {confirm && <Modal title="내 평가를 지울까요?" close={() => setConfirm(false)} busy={waiting}>
            <p>둘의 평가와 평균이 다시 가려져요. 이미 본 내용은 되돌릴 수 없어요. 방문과 사진은 남아요.</p>
            {error && <p role="alert">{error}</p>}
            <button disabled={waiting} onClick={() => setConfirm(false)}>그대로 두기</button>
            <button disabled={waiting} onClick={remove}>삭제하기</button>
        </Modal>}
    </section>
}
