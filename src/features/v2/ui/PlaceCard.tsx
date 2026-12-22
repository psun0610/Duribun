import { useState } from 'react'
import Image from 'next/image'
import { Art } from './Art'

import { photoUrl, type Place } from '../types'
import type { Session, Target } from './types/ui.types'
import { categories } from './const/journal.const'
import { message, reviewStatus, formatDay } from './utils/journal.utils'
import { Modal } from './Modal'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    place: Place
    list: boolean
    detail: (target:Target) => void
}

export const PlaceCard = ({session, place, list, detail}: Props) => {
    const [broken, setBroken] = useState('')
    const [error, setError] = useState('')
    const [confirm, setConfirm] = useState(false)
    const {id, name, category, thumbnail, mine, partner, myRated, partnerRated} = place
    const setInterest = async (confirmed = false) => {
        setError('')
        const result = await session.save('interest', {id, value:!mine, confirmed})
        if (result.error === 'confirm_removal') return setConfirm(true)
        setConfirm(false)
        if (result.error === 'visited' || result.kind === 'visited') detail({id})
        else if (!result.ok) setError(message(result))
    }
    if (place.kind !== 'visited') return <article className={styles.candidate}>
        <div className={styles.placeHeading}>
            <Art category={category}/>
            <div>
                <h2>{name}</h2>
                <small>{categories[category]} · {place.address}</small>
            </div>
            <strong>{place.kind === 'legacy' ? '방문 확인 필요' : mine ? partner ? '둘 다' : '나만' : '상대만'}</strong>
        </div>
        <div className={styles.row}>
            <button className={!mine ? styles.primary : undefined} disabled={session.busy} onClick={() => void setInterest()}>
                {place.kind === 'legacy' ? '가볼 곳에 두기' : mine ? '내 관심 취소' : '나도 가고 싶어'}
            </button>
            <button className={mine ? styles.primary : undefined} disabled={session.busy}
                onClick={() => detail({id,visit:true})}>다녀왔어요</button>
        </div>
        {error && <p role="alert">{error}</p>}
        {confirm && <Modal title="내 관심을 취소할까요?" busy={session.busy} close={() => setConfirm(false)}>
            <p>마지막 관심을 취소하면 둘의 목록에서 {name}이 사라져요.</p>
            <button disabled={session.busy} onClick={() => setConfirm(false)}>그대로 두기</button>
            <button disabled={session.busy} onClick={() => void setInterest(true)}>내 관심 취소</button>
        </Modal>}
    </article>

    return <button className={list ? styles.listItem : styles.tile} onClick={() => detail({id})}>
        <span className={styles.thumbnail}>
            {thumbnail && broken !== thumbnail ? <Image src={(session.api.photo ?? photoUrl)(thumbnail, true)}
                unoptimized width={140} height={140} alt="" onError={() => setBroken(thumbnail)}/>
                : <Art category={category}/>}
            {!(myRated && partnerRated) && <i data-status={myRated ? 'wait' : partnerRated ? 'turn' : 'none'}/>}
        </span>
        <span className={styles.summary}>
            <span><b>{name}</b>{myRated && partnerRated && place.average != null && <em>★{place.average.toFixed(1)}</em>}</span>
            {list && <small>{formatDay(place.date)}</small>}
            <small>{reviewStatus(place)}</small>
        </span>
    </button>
}
