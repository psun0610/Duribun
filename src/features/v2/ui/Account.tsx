import { useState } from 'react'
import Image from 'next/image'
import { UserRound } from 'lucide-react'

import type { Session, Sheet } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { Modal } from './Modal'
import styles from './Journal.module.scss'

interface Props { session:Session; sheet?:Sheet; open:(sheet?:Sheet)=>void }

export const Account = ({session, sheet, open}: Props) => {
    const {state, api, busy, save} = session
    const [error, setError] = useState('')
    const [confirm, setConfirm] = useState(false)
    const close = () => { setError(''); setConfirm(false); open() }
    const disconnect = async () => {
        if (!confirm) return setConfirm(true)
        const result = await save('disconnect', {coupleId:state.coupleId})
        if (!result.ok) setError(message(result))
    }
    const edit = async (data: FormData) => {
        const displayName = String(data.get('displayName')).trim()
        if (!displayName) return setError('닉네임을 입력해 주세요.')
        const result = await save('profile', {displayName, avatar:data.get('avatar')})
        if (result.ok) close()
        else setError(message(result))
    }

    return <section className={styles.stack}>
        <article className={styles.identity}>
            {state.self?.avatarUrl ? <Image src={state.self.avatarUrl} width={72} height={72}
                className={styles.avatar} alt="" unoptimized/> : <UserRound size={42}/>}
            <h2>{state.self?.displayName}</h2>
            <button aria-label="내 프로필 수정" onClick={() => open('profile')}>수정</button>
        </article>
        <article className={styles.group}>
            <h2>{state.name}</h2>
            <p>{state.partner?.displayName}님과 연결돼 있어요.</p>
            <button onClick={() => open('disconnect')}>{copy.disconnect}</button>
            <button onClick={() => void api.logout()}>로그아웃</button>
        </article>
        {sheet === 'profile' && <Modal title={copy.profile} busy={busy} close={close}>
            <form className={styles.stack} onSubmit={event => {
                event.preventDefault()
                void edit(new FormData(event.currentTarget))
            }}>
                <label>닉네임<input name="displayName" maxLength={20} required defaultValue={state.self?.displayName}/></label>
                <label>내 이메일<input disabled value={state.self?.email ?? ''}/></label>
                <label>프로필 사진<select name="avatar">
                    <option value="keep">지금 사진 유지하기</option>
                    <option value="default">기본 사진으로 바꾸기</option>
                    {state.providerAvatar && <option value="provider">로그인한 계정 사진으로 바꾸기</option>}
                </select></label>
                {error && <p role="alert">{error}</p>}
                <button className={styles.primary} disabled={busy}>저장하기</button>
            </form>
        </Modal>}
        {sheet === 'disconnect' && <Modal title={copy.disconnect} close={close} busy={busy}>
            <h2>{confirm ? '지금 연결 끊기를 신청할까요?' : '신청 즉시 둘 다 기록을 볼 수 없어요'}</h2>
            <p>{copy.expire}</p>
            <p>{copy.scope}</p>
            {error && <p role="alert">{error}</p>}
            <button className={styles.dark} onClick={close} disabled={busy}>연결 유지하기</button>
            <button onClick={disconnect} disabled={busy}>{confirm ? '연결 끊기 신청하기' : '다음'}</button>
        </Modal>}
    </section>
}
