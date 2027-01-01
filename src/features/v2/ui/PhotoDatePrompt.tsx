import { BottomCTA } from '@/components/ui/BottomCTA'
import { Button } from '@/components/ui/Button'
import { useState } from 'react'
import { CalendarDays } from 'lucide-react'
import type { Place } from '../types'
import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { formatDay, message, unavailable } from './utils/journal.utils'
import { BottomSheet } from '@/components/ui/BottomSheet'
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
        if (busy || place.kind!=='visited' || (place.date && date>=place.date)) return
        setError('')
        const result = await session.save('updatePlace',{id:place.id,version:place.version,date}).catch(unavailable)
        if (result.ok) close()
        else setError(message(result))
    }
    return <BottomSheet title={copy.visitDateTitle} className={s.datePrompt} close={close} busy={session.busy}>
        <p><CalendarDays aria-hidden size={22}/>{formatDay(date)}{place.date?'로 방문일을 변경할까요?':'에 방문하셨나요?'}</p>
        {error && <p role="alert">{error}</p>}
        <BottomCTA>
            <Button variant="primary" type="button" disabled={busy} onClick={confirm}>
                {place.date?'변경하기':copy.usePhotoDate}
            </Button>
            <Button variant="neutral" type="button" disabled={session.busy} className={s.keepDate} onClick={close}>
                {place.date?'기존 날짜 유지':copy.keepDateUnknown}
            </Button>
        </BottomCTA>
    </BottomSheet>
}
