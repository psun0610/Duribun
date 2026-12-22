import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'

import type { Session, Tab, Target } from './types/ui.types'
import { copy, categories } from './const/journal.const'
import { dayInKorea, message, formatDay } from './utils/journal.utils'
import { useQuery } from './hooks/useJournal'
import { Modal } from './Modal'
import { Photos } from './Photos'
import { Reviews } from './Reviews'
import styles from './Journal.module.scss'

interface Props {
    session: Session
    target: Target
    close: () => void
    show: (tab: Tab, text?: string) => void
    saved: (id:string) => void
}

export const Detail = ({session, target, close, show, saved}:Props) => {
    const {id} = target
    const {result, pending} = useQuery(session, 'detail', {id})
    const [done, setDone] = useState(target.done)
    const [write, setWrite] = useState(target.write ?? false)
    const [edit, setEdit] = useState(false)
    const [date, setDate] = useState<string>()
    const [undo, setUndo] = useState(false)
    const [error, setError] = useState('')
    const [uploading, setUploading] = useState(false)
    const {save, busy, refresh} = session
    const place = result?.place
    if (!result || !result.ok || !place) return <Modal title="방문 기록" close={close}>
        {!result ? <p role="status">{copy.loading}</p> : <>
            <p role="alert">{message(result)}</p>
            <button onClick={refresh}>다시 불러오기</button>
        </>}
    </Modal>

    const {kind, version, name, address, category, canUndo, fromCandidate} = place
    const visited = kind === 'visited'
    const selectedDate = date ?? place.date ?? dayInKorea()
    const process = async (action:'interest'|'visit'|'undo') => {
        setError('')
        const response = await save(action, {
            id, version, ...(action === 'interest' ? {value:true} : {date:selectedDate}),
        })
        if (!response.ok) {
            setUndo(false)
            if (response.error === 'visited') return refresh()
            if (response.error === 'conflict' && action === 'visit') setEdit(true)
            return setError(message(response))
        }
        if (action === 'interest') show('wish', '내 관심을 저장했어요.')
        else if (action === 'undo') {
            if (fromCandidate) show('wish', '가볼 곳에 이전 관심을 복원했어요.')
            else show('home', '방문 기록을 지웠어요.')
        } else if (visited) {
            setEdit(false)
            setDate(undefined)
        } else saved(id)
    }
    const waiting = busy || pending || uploading
    const about = <div className={styles.stack}>
        <small>{categories[category]} · {address}</small>
        {visited && <strong>{formatDay(place.date)}</strong>}
    </div>
    if (!visited || edit) return <Modal title={name} close={close} busy={busy}>
        {about}
        {!visited && !target.visit && <>
            <p>{kind === 'legacy' ? copy.legacy : '이미 가볼 곳에 있어요.'}</p>
            {place.mine ? <button onClick={() => show('wish')}>가볼 곳 보기</button>
                : <button disabled={waiting} onClick={() => process('interest')}>나도 가고 싶어</button>}
        </>}
        <form className={styles.stack} onSubmit={event => {event.preventDefault(); void process('visit')}}>
            <label>다녀온 날<input type="date" required max={dayInKorea()} value={selectedDate}
                onChange={event => setDate(event.target.value)}/></label>
            <p>{visited ? '두 사람의 방문일이 함께 바뀌어요.'
                : kind === 'legacy' ? '선택한 날짜로 홈에 기록해요.'
                : '저장하면 가볼 곳에서 빠지고 홈에 남아요. 사진과 별점은 나중에 남겨도 돼요.'}</p>
            {error && <p role="alert">{error}</p>}
            <button className={styles.primary} disabled={waiting}>
                {busy ? copy.busy : visited ? '방문일 바꾸기' : '방문 저장하기'}
            </button>
        </form>
        {visited && (canUndo ? <button onClick={() => setUndo(true)}>방문 취소하기</button>
            : <p>사진이나 평가가 있어 방문을 취소할 수 없어요. 각자 남긴 자료만 지울 수 있어요.</p>)}
        <button disabled={waiting} onClick={() => {
            if (visited) { setEdit(false); setError(''); setDate(undefined) }
            else close()
        }}>취소</button>
        {undo && <Modal title="방문을 취소할까요?" busy={busy} close={() => setUndo(false)}>
            <p>{fromCandidate ? '홈에서 빠지고 가볼 곳에 이전 관심이 그대로 돌아와요.'
                : '홈에서 이 방문 기록만 지워져요. 가볼 곳에는 추가되지 않아요.'}</p>
            <button disabled={waiting} onClick={() => setUndo(false)}>방문 유지하기</button>
            <button disabled={waiting} onClick={() => process('undo')}>방문 취소하기</button>
        </Modal>}
    </Modal>

    const photos = <Photos session={session} place={place} uploading={uploading} setUploading={setUploading}/>
    const open = place.myRated && place.partnerRated
    return <Modal title={name} close={close} busy={waiting}>
        {about}
        {pending && <p role="status">{copy.loading}</p>}
        {done ? <section className={styles.empty}>
            <span><CheckCircle2/></span>
            <h2>홈에 방문을 남겼어요</h2>
            {fromCandidate && <p>가볼 곳에서 빠졌어요.</p>}
            <p>{copy.review}</p>
            <button className={styles.primary} onClick={() => { setDone(false); setWrite(true) }}>별점 남기기</button>
            <button onClick={() => setDone(false)}>나중에</button>
        </section> : <>
            {!open && photos}
            <Reviews session={session} place={place} tags={result.tags ?? []} waiting={waiting}
                write={write} setWrite={setWrite} next={() => show('wish')}/>
            {open && photos}
            <button onClick={refresh} disabled={waiting}>새로고침</button>
            <button disabled={waiting} onClick={() => setEdit(true)}>방문일 수정 또는 방문 취소</button>
        </>}
    </Modal>
}
