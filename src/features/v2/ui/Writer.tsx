import { Star, StarHalf } from 'lucide-react'
import { useState } from 'react'
import type { Place, Tag } from '../types'
import type { Session } from './types/ui.types'
import { copy, scores } from './const/journal.const'
import { message } from './utils/journal.utils'
import { Modal } from './Modal'
import styles from './Journal.module.scss'

interface Props { place:Place; tags:Tag[]; session:Session; close:()=>void }

export const Writer = ({place, tags, session, close}:Props) => {
    const [original] = useState(place)
    const my = original.myReview
    const initialRating = my && !my.legacy && !my.incomplete ? my.rating : undefined
    const [rating, setRating] = useState(initialRating)
    const [comment, setComment] = useState(my?.comment ?? '')
    const [selected, setSelected] = useState(() => (my?.tagIds ?? []).filter(id => tags.some(t => t.id === id)).slice(0, 5))
    const [error, setError] = useState('')
    const [version, setVersion] = useState(place.version)
    const conflict = version !== place.version
    const dirty = rating !== initialRating || comment !== (my?.comment ?? '') ||
        selected.join() !== (my?.tagIds ?? []).join()
    const leave = () => { if (!dirty || window.confirm(copy.discard)) close() }
    const submit = async () => {
        if (!rating || conflict) return
        const response = await session.save('review', {id:place.id, version, rating, tagIds:selected, comment})
        if (response.ok) close()
        else setError(message(response))
    }
    return <Modal title={place.name + ' · 별점 남기기'} busy={session.busy} close={leave}>
        <h2>얼마나 좋았나요?</h2>
        <small>아래 숫자로 별점을 골라 주세요.</small>
        <div className={styles.stars} aria-hidden>
            {[1,2,3,4,5].map(value => value === (rating ?? 0) + .5
                ? <StarHalf key={value} fill="currentColor" size={28}/>
                : <Star key={value} fill={value <= (rating ?? 0) ? 'currentColor' : 'none'} size={28}/>)}
        </div>
        <div className={styles.ratings} aria-label="별점" role="group">
            {scores.map(value => <button key={value} aria-pressed={value === rating}
                onClick={() => setRating(value)}>{value.toFixed(1)}</button>)}
        </div>
        <small>{rating ? rating.toFixed(1) + '점 선택' : '0.5점부터 5점까지 골라 주세요.'}</small>
        {!!tags.length && <>
            <h3>어떤 점이 좋았나요? · 선택</h3>
            <small>최대 5개 · {selected.length}개 선택</small>
            <div className={styles.chips}>
                {tags.map(({id,label}) => {
                    const checked = selected.includes(id)
                    return <button key={id} aria-pressed={checked} disabled={!checked && selected.length >= 5}
                        onClick={() => setSelected(checked ? selected.filter(item => item !== id) : [...selected, id])}>
                        {checked ? '✓ ' : ''}{label}
                    </button>
                })}
            </div>
        </>}
        <label>한 줄로 남긴다면? · 선택
            <input value={comment} maxLength={100} onChange={event => setComment(event.target.value)}/>
        </label>
        <small>{comment.length}자 · 최대 100자</small>
        <p>{copy.review}</p>
        {error && <p role="alert">{error}</p>}
        {conflict && <section className={styles.box}>
            <b>최근 변경을 확인해 주세요.</b>
            <p>{place.myReview ? '현재 내 평가 · ' + place.myReview.rating + '점 · ' + place.myReview.comment : '현재 내 평가가 없어요.'}</p>
            <button onClick={() => {setVersion(place.version); setError('')}}>확인하고 작성 이어가기</button>
        </section>}
        <button disabled={!rating || session.busy || conflict} className={styles.primary} onClick={submit}>
            {session.busy ? copy.busy : place.myRated ? '변경 저장하기' : '별점 남기기'}
        </button>
    </Modal>
}
