import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { useState } from 'react'
import {
    Bell, BookOpen, CalendarHeart, Camera, ChevronRight, Coffee, Heart, LogOut, Shirt,
    Share2, HeartHandshake, MailOpen, NotebookPen, PawPrint, SlidersHorizontal, Unlink, UserRound, Utensils,
} from 'lucide-react'

import type { Session, Sheet, PlaceList } from './types/ui.types'
import { categories, categoryKeys, copy } from './const/journal.const'
import { petName } from './utils/petName'
import { message } from './utils/journal.utils'
import { SkeletonImage } from './SkeletonImage'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PairForm } from './guide/PairForm'
import { GrowthGauge } from './GrowthGauge'
import { Companion } from './Companion'
import { PUSH_COPY } from './const/push.const'
import { PushPanel } from './PushPanel'
import { useAnniversaryView } from './hooks/useAnniversaryView'
import { ThemeMenu, ThemePanel } from './ThemePanel'
import { Skeleton } from './Skeleton'
import loadingStyle from './Skeleton.module.scss'
import styles from './Journal.module.scss'
import account from './Account.module.scss'

interface Props { wardrobe:()=>void; choose:()=>void; replay:()=>void; data:PlaceList; session:Session; sheet?:Sheet; open:(sheet?:Sheet)=>void }

export const Account = ({data, session, sheet, open, choose, replay, wardrobe}: Props) => {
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
        if (busy) return
        const displayName = String(data.get('displayName')).trim()
        if (!displayName) return setError('닉네임을 입력해 주세요.')
        setError('')
        const result = await save('profile', {displayName, avatar:data.get('avatar')})
        if (result.ok) close()
        else setError(message(result))
    }

    useAnniversaryView(session, sheet === 'pair')
    const pet = state.pair?.pet
    const name = petName(state)
    const {places,result} = data
    const seen = new Set(places.map(place => place.category))
    return <section className={styles.profile}>
        <header className={account.heading}>
            <Button variant="neutral" className={`${styles.pose} ${loadingStyle.preview}`} onClick={() => open('book')} data-notebook-trigger aria-label={name+'의 수첩'}>
                {state.growth || pet?.accepted ? <Companion state={state}/> :
                    <SkeletonImage unoptimized loading="eager" src="/duri/hello.webp" alt="" width={96} height={96}/>}
            </Button>
            <h1>
                <span>{state.self?.displayName}</span>
                <Heart size={18} role="img" aria-label="하트" fill="currentColor"/>
                <span>{state.partner?.displayName}</span>
            </h1>
        </header>
        <div className={account.group}>
            <Button variant="neutral" onClick={()=>open('couple')}>
                <UserRound aria-hidden/><span>커플 정보 보기</span><ChevronRight aria-hidden/>
            </Button>
            <Button variant="neutral" onClick={()=>open('sharedPosts')}>
                <Share2 aria-hidden/><span>우리가 공유한 후기</span><ChevronRight aria-hidden/>
            </Button>
            <Button variant="neutral" onClick={() => open('book')} disabled={!result?.ok}>
                <NotebookPen aria-hidden/><span>{name}의 수첩</span>
                {data.pending && !result && <Skeleton variant="action" label={copy.loading}/>}
                {result?.ok && <small>
                    <span>도장 {places.length}개</span>
                    <span className={account.stamps} aria-hidden>
                        <Utensils data-seen={seen.has('restaurant')}/>
                        <Coffee data-seen={seen.has('cafe')}/>
                        <Camera data-seen={seen.has('activity')}/>
                    </span>
                    <span className={styles.sr}>{categoryKeys.filter(key => seen.has(key)).map(key => categories[key]).join(', ')}</span>
                </small>}
                <ChevronRight aria-hidden/>
            </Button>
            <Button variant="neutral" data-closet-trigger onClick={event=>{event.currentTarget.focus({preventScroll:true});wardrobe()}}>
                <Shirt aria-hidden/><span>{name}의 옷장</span>
                {state.growth && <small>
                    <span className={account.gauge}><GrowthGauge xp={state.growth.xp}/></span>
                </small>}
                <ChevronRight aria-hidden/>
            </Button>
            {state.pair && (state.growth?.pet || !pet?.accepted) && <Button variant="neutral" onClick={choose}>
                <PawPrint aria-hidden/><span>{state.growth?.pet ? name+'의 이름과 모습' : '캐릭터 고르기'}</span>
                <ChevronRight aria-hidden/>
            </Button>}
        </div>
        <section className={account.group}>
            <h2>앱 설정</h2>
            <Button variant="neutral" onClick={()=>open('sharing')}>
                <HeartHandshake aria-hidden/><span>추천 공유 설정</span><ChevronRight aria-hidden/>
            </Button>
            <Button variant="neutral" onClick={() => open('settings')}>
                <SlidersHorizontal aria-hidden/><span>홈 지도 설정</span><ChevronRight aria-hidden/>
            </Button>
            <ThemeMenu open={()=>open('theme')}/>
            {session.push && <Button variant="neutral" type="button" onClick={() => open('push')} aria-haspopup="dialog">
                <Bell aria-hidden/><span>{PUSH_COPY.settings}</span>
                <small>{session.push.value ? session.push.value.enabled && session.push.value.subscribed ? '켜짐' : '꺼짐' : ''}</small>
                <ChevronRight aria-hidden/>
            </Button>}
        </section>
        <section className={account.group}>
            <h2>도움말</h2>
            <Button variant="neutral" onClick={() => open('legend')}>
                <MailOpen aria-hidden/><span>도장 읽는 법</span><ChevronRight aria-hidden/>
            </Button>
            {state.pair && <Button variant="neutral" onClick={replay}>
                <BookOpen aria-hidden/><span>시작 가이드 다시 보기</span><ChevronRight aria-hidden/>
            </Button>}
        </section>
        <article className={account.group}>
            <header>
                <h2>계정</h2>
                <p id="partner-connection">
                    {!state.pair && <span>{state.name || '우리 커플'} </span>}
                    <span>{state.partner?.displayName}님과 연결돼 있어요.</span>
                </p>
            </header>
            <Button variant="neutral" aria-label="내 프로필 수정" aria-describedby="my-display-name" onClick={() => open('profile')}>
                {state.self?.avatarUrl ? <span className={loadingStyle.avatar}>
                    <SkeletonImage src={state.self.avatarUrl} width={24} height={24}
                        className={styles.avatar} alt="" unoptimized/>
                </span> : <UserRound aria-hidden/>}
                <span>{copy.profile}</span><small id="my-display-name">{state.self?.displayName}</small>
                <ChevronRight aria-hidden/>
            </Button>
            {state.pair && <Button variant="neutral" onClick={() => open('pair')}>
                <CalendarHeart aria-hidden/><span>커플 정보 수정</span>
                <small>
                    {state.name && <span>{state.name}</span>}
                    {state.pair.startedOn && <time dateTime={state.pair.startedOn}>{state.pair.startedOn.replaceAll('-', '. ')}</time>}
                    {!state.name && !state.pair.startedOn && '이름과 사귄 날짜'}
                </small>
                <ChevronRight aria-hidden/>
            </Button>}
            <Button variant="neutral" onClick={() => open('disconnect')} aria-describedby="partner-connection">
                <Unlink aria-hidden/><span>{copy.disconnect}</span>
                <ChevronRight aria-hidden/>
            </Button>
            <Button variant="neutral" onClick={() => void api.logout()}>
                <LogOut aria-hidden/><span>로그아웃</span>
            </Button>
        </article>
        {sheet === 'pair' && <PairForm session={session} editing onContinue={close}/>}
        {sheet === 'push' && session.push && <PushPanel push={session.push} close={close}/>}
        {sheet === 'theme' && <ThemePanel close={close}/>}
        {sheet === 'profile' && <BottomSheet title={copy.profile} busy={busy} close={close}>
            <form className={styles.stack} onSubmit={event => {
                event.preventDefault()
                void edit(new FormData(event.currentTarget))
            }}>
                <label>닉네임<Input name="displayName" maxLength={20} required defaultValue={state.self?.displayName}/></label>
                <label>내 이메일<Input disabled value={state.self?.email ?? ''}/></label>
                <label>프로필 사진<Select aria-label="프로필 사진" name="avatar">
                    <option value="keep">지금 사진 유지하기</option>
                    <option value="default">기본 사진으로 바꾸기</option>
                    {state.providerAvatar && <option value="provider">로그인한 계정 사진으로 바꾸기</option>}
                </Select></label>
                {error && <p role="alert">{error}</p>}
                <div data-sheet-actions><Button type="submit" variant="primary" disabled={busy}>저장하기</Button></div>
            </form>
        </BottomSheet>}
        {sheet === 'disconnect' && <BottomSheet steps={confirm ? 2 : 1} title={copy.disconnect} close={confirm ? () => setConfirm(false) : close} busy={busy}>
            <h2>{confirm ? '지금 연결 끊기를 신청할까요?' : '신청 즉시 둘 다 기록을 볼 수 없어요'}</h2>
            <p>{copy.expire}</p>
            <p>{copy.scope}</p>
            {error && <p role="alert">{error}</p>}
            <Button variant="dark" onClick={close} disabled={busy}>연결 유지하기</Button>
            <Button variant="neutral" onClick={disconnect} disabled={busy}>{busy ? <Skeleton variant="action" label={copy.busy}/> : confirm ? '연결 끊기 신청하기' : '다음'}</Button>
        </BottomSheet>}
    </section>
}
