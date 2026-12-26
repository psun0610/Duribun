import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { Place } from '../types'
import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { formatDay, message, unavailable } from './utils/journal.utils'
import { Modal } from './Modal'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'

interface Props {
    date: string
    place: Place
    session: Session
    pending: boolean
    close: () => void
}

export const PhotoDatePrompt = ({date,place,session,pending,close}:Props) => {
    const [error,setError] = useState('')
    const busy = pending || session.busy
    const confirm = async () => {
        if (busy || place.date!==null) return
        setError('')
        const result = await session.save('updatePlace',{id:place.id,version:place.version,date}).catch(unavailable)
        if (result.ok) close()
        else setError(message(result))
    }
    return <Modal title={copy.visitDateTitle} className={s.datePrompt} close={close} busy={session.busy}>
        <p><CalendarDays aria-hidden size={22}/>{formatDay(date)}에 방문하셨나요?</p>
        {error && <p role="alert">{error}</p>}
        <button type="button" className={styles.primary} disabled={busy} onClick={confirm}>
            {session.busy ? <Skeleton variant="action" label={copy.busy}/> : copy.usePhotoDate}
        </button>
        <button type="button" disabled={session.busy} className={s.keepDate} onClick={close}>{copy.keepDateUnknown}</button>
    </Modal>
}
