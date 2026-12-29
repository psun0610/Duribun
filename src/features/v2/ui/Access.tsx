import { Button } from '@/components/ui/Button'
import { PushPanel } from './PushPanel'
import { PUSH_COPY } from './const/push.const'
import { useState } from 'react'
import { LockKeyhole } from 'lucide-react'

import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message, localTime } from './utils/journal.utils'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export const Access = ({session}: {session:Session}) => {
    const {state, api, busy, save, refresh} = session
    const [error, setError] = useState('')
    const [settings, setSettings] = useState(false)
    const restore = async () => {
        const response = await save('restore', {coupleId: state.coupleId})
        if (!response.ok) setError(message(response))
    }
    return <section className={styles.quiet}>
        <LockKeyhole/>
        {state.status === 'locked' ? <>
            <h1>연결 끊기를 신청했어요</h1>
            <p>두 사람 모두 지금은 기록을 볼 수 없어요.</p>
            <article className={styles.box}>
                <h2>되돌릴 수 있는 기간 7일</h2>
                <small>신청한 시각&ensp;한국 시간</small>
                <strong>{localTime(state.requestedAt)}</strong>
                <small>취소 마감과 삭제 예정 시각&ensp;한국 시간</small>
                <strong>{localTime(state.deleteAfter)}</strong>
                <p>{copy.expire}</p>
            </article>
            <p>{copy.restore}</p>
            <Button variant="dark" disabled={busy} onClick={restore}>{busy ? <Skeleton variant="action" label={copy.busy}/> : '연결 끊기 취소하기'}</Button>
        </> : state.status === 'deleting' ? <>
            <h1>기록을 지우고 있어요</h1>
            <p>취소 기한이 지났어요. 파일까지 모두 정리되면 다시 연결할 수 있어요.</p>
            <Button variant="neutral" onClick={refresh}>정리 상태 확인하기</Button>
        </> : <>
            <h1>연결된 상대가 없어요</h1>
            <p>내 계정과 프로필은 그대로예요.</p>
            <a href="/couple/connect">둘이 연결하기</a>
        </>}
        {error && <p role="alert">{error}</p>}
        {state.status === 'locked' && session.push && <>
            <Button variant="neutral" disabled={busy} onClick={() => setSettings(true)}>{PUSH_COPY.settings}</Button>
            {settings && <PushPanel push={session.push} close={() => setSettings(false)}/>}
        </>}
        <Button variant="neutral" disabled={busy} onClick={() => void api.logout()}>로그아웃</Button>
    </section>
}
