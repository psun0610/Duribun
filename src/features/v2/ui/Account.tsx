import { useState } from 'react'
import { Camera, ChevronRight, Coffee, Footprints, MailOpen, SlidersHorizontal, UserRound, Utensils } from 'lucide-react'

import type { Session, Sheet, PlaceList } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { SkeletonImage } from './SkeletonImage'
import { Modal } from './Modal'
import { ThemeMenu, ThemePanel } from './ThemePanel'
import { Skeleton } from './Skeleton'
import loadingStyle from './Skeleton.module.scss'
import styles from './Journal.module.scss'

interface Props { data:PlaceList; session:Session; sheet?:Sheet; open:(sheet?:Sheet)=>void }

export const Account = ({data, session, sheet, open}: Props) => {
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

    const {places,result} = data
    return <section className={styles.profile}>
        <button className={`${styles.pose} ${loadingStyle.preview}`} onClick={() => open('book')} aria-label="두리의 수첩">
            <SkeletonImage unoptimized loading="eager" src="/duri/hello.webp" alt="" width={138} height={145}/>
        </button>
        <h1>{state.self?.displayName}와 {state.partner?.displayName}</h1>
        <div className={styles.menus}>
            <button onClick={() => open('book')} disabled={!result?.ok}>
                <span>
                    <b>두리의 수첩</b>
                    {data.pending && !result && <Skeleton variant="action" label={copy.loading}/>}
                    {result?.ok && <small>함께 모은 도장 {places.length}개</small>}
                </span>
                <i data-seen={places.some(p => p.category === 'restaurant')}><Utensils size={16}/></i>
                <i data-seen={places.some(p => p.category === 'cafe')}><Coffee size={16}/></i>
                <i data-seen={places.some(p => p.category === 'activity')}><Camera size={16}/></i>
                <ChevronRight size={17}/>
            </button>
            <button onClick={() => open('growth')} disabled={!result?.ok}>
                <Footprints size={17}/><span>두리의 성장 여행</span><ChevronRight size={17}/>
            </button>
            <button onClick={() => open('settings')}>
                <SlidersHorizontal size={17}/><span>홈 지도 설정</span><ChevronRight size={17}/>
            </button>
            <ThemeMenu open={()=>open('theme')}/>
            <button onClick={() => open('legend')}>
                <MailOpen size={17}/><span>도장 읽는 법</span><ChevronRight size={17}/>
            </button>
        </div>
        <article className={styles.identity}>
            {state.self?.avatarUrl ? <span className={loadingStyle.avatar}>
                <SkeletonImage src={state.self.avatarUrl} width={72} height={72}
                    className={styles.avatar} alt="" unoptimized/>
            </span> : <UserRound size={42}/>}
            <h2>{state.self?.displayName}</h2>
            <button aria-label="내 프로필 수정" onClick={() => open('profile')}>수정</button>
        </article>
        <article className={styles.group}>
            <h2>{state.name}</h2>
            <p>{state.partner?.displayName}님과 연결돼 있어요.</p>
            <button onClick={() => open('disconnect')}>{copy.disconnect}</button>
            <button onClick={() => void api.logout()}>로그아웃</button>
        </article>
        {sheet === 'theme' && <ThemePanel close={close}/>}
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
                <button className={styles.primary} disabled={busy}>{busy ? <Skeleton variant="action" label={copy.busy}/> : '저장하기'}</button>
            </form>
        </Modal>}
        {sheet === 'disconnect' && <Modal title={copy.disconnect} close={close} busy={busy}>
            <h2>{confirm ? '지금 연결 끊기를 신청할까요?' : '신청 즉시 둘 다 기록을 볼 수 없어요'}</h2>
            <p>{copy.expire}</p>
            <p>{copy.scope}</p>
            {error && <p role="alert">{error}</p>}
            <button className={styles.dark} onClick={close} disabled={busy}>연결 유지하기</button>
            <button onClick={disconnect} disabled={busy}>{busy ? <Skeleton variant="action" label={copy.busy}/> : confirm ? '연결 끊기 신청하기' : '다음'}</button>
        </Modal>}
    </section>
}
