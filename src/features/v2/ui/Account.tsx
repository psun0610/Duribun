import { Bookmark } from 'lucide-react'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { ProfilePhotoPicker } from '../avatar/ProfilePhotoPicker'
import { ReviewPreferences } from '@/features/profile/components/ReviewPreferences'
import { togetherDays } from './guide/utils/pair.utils'
import { dayInKorea } from './utils/journal.utils'
import { CoupleLinks, SettingsLinks } from './JournalMenus'
import { Avatar, Button, MenuItem, MenuList } from '@/components/ui'
import { companionParticle } from './utils/companionParticle'
import { Input } from '@/components/ui/Field'
import { useState } from 'react'
import {
    Bell, BookOpen, Camera, ChevronRight, Heart, Pencil, LogOut,
    MailOpen, Unlink, UserRound, ShieldCheck, UserRoundMinus,
} from 'lucide-react'

import type { Session, Sheet, PlaceList } from './types/ui.types'
import { copy } from './const/journal.const'
import { petName } from './utils/petName'
import { message } from './utils/journal.utils'
import { PetArt } from './pet/PetArt'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PairForm } from './guide/PairForm'
import { Companion } from './Companion'
import { PUSH_COPY } from './const/push.const'
import { PushPanel } from './PushPanel'
import { useAnniversaryView } from './hooks/useAnniversaryView'
import { ThemeMenu, ThemePanel } from './ThemePanel'
import { Skeleton } from './Skeleton'
import loadingStyle from './Skeleton.module.scss'
import styles from './Journal.module.scss'
import account from './Account.module.scss'

interface Props { room:()=>void; replay:()=>void; data:PlaceList; session:Session; sheet?:Sheet; open:(sheet?:Sheet)=>void }

export const Account = ({session, sheet, open, replay, room}: Props) => {
    const {state, api, busy, save} = session
    const [error, setError] = useState('')
    const [confirm, setConfirm] = useState(false)
    const [cropped,setCropped]=useState<string>()
    const close = () => { setCropped(undefined); setError(''); setConfirm(false); open() }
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
        if (cropped && !state.self?.id) return setError('계정을 확인해 주세요.')
        const reviewPreferences=state.pair?.reviewStyle && data.has('gender')
            ? {gender:data.get('gender')||null,tint:null} : undefined
        const result = await save('profile', {displayName,avatar:'keep',...(reviewPreferences?{reviewPreferences}:{}),...(cropped?{cropped,owner:state.self?.id}:{})})
        if (result.ok) close()
        else setError(message(result))
    }

    useAnniversaryView(session, sheet === 'pair')
    const pet = state.pair?.pet
    const name=petName(state)
    const other=state.growth?.partner
    const particle=companionParticle(name)
    const hasPet=!!state.growth?.pet || !!pet?.accepted
    const pairName=hasPet && other?.pet.name.trim() ? name+particle+' '+other.pet.name.trim() : name
    const started=state.pair?.startedOn
    const face = (person: typeof state.partner) => person?.avatarUrl ?
        <Avatar src={person.avatarUrl} size={72} name={person.displayName}/> : <span><UserRound aria-hidden/></span>
    return <section className={styles.profile}>
        <header className={account.heading}>
            <Button variant="custom" className={account.myPhoto} aria-label="내 프로필 사진 변경" aria-haspopup="dialog"
                onClick={()=>open('profile')}>
                <span className={account.faces}>{face(state.self)}</span>
                <span className={account.camera}><Camera size={15} aria-hidden/></span>
            </Button>
            <Button variant="custom" className={account.pairInfo} aria-label={state.pair?'커플 정보 수정':'커플 정보 보기'} onClick={()=>open(state.pair?'pair':'couple')}>
                <span className={account.faces}>{face(state.partner)}</span>
                <span className={account.names}>
                    <strong><span>{state.self?.displayName}</span><Heart aria-label="하트" size={16}/><span>{state.partner?.displayName}</span></strong>
                    {started && <small>함께한 지 {togetherDays(started,dayInKorea()).toLocaleString('ko-KR')}일째</small>}
                </span>
                {state.pair && <Pencil size={18} aria-hidden/>}
            </Button>
        </header>
        <Button variant="custom" className={account.care} aria-label={pairName+' 돌보기'} data-room-trigger onClick={room}>
            {hasPet && <span className={account.companion} aria-hidden>
                <Companion state={state}/>
                {other && <PetArt species={other.pet.species} item={other.item} count={other.xp} pose={other.pose} motion={false}/>}
            </span>}
            <strong><span>{name}</span>{hasPet && other?.pet.name.trim() && <>{particle} <span>{other.pet.name.trim()}</span></>} 돌보기</strong>
            <ChevronRight aria-hidden size={16}/>
        </Button>
        <MenuList as="section">
            <h2>내 기록</h2>
            <MenuItem icon={state.self?.avatarUrl ? <Avatar className={loadingStyle.avatar} size={24}
                name={state.self.displayName} src={state.self.avatarUrl} imageClassName={styles.avatar}/> : <UserRound aria-hidden/>} label={copy.profile} aria-label="내 프로필 수정" aria-describedby="my-display-name" onClick={() => open('profile')}>
                <small id="my-display-name">{state.self?.displayName}</small>
            </MenuItem>
            <CoupleLinks open={open}/>
            <MenuItem icon={<Bookmark aria-hidden/>} label="북마크한 장소" onClick={()=>open('venueBookmarks')}/>
        </MenuList>
        <MenuList as="section">
            <SettingsLinks open={open}/>
            {session.push && <MenuItem icon={<Bell aria-hidden/>} label={PUSH_COPY.settings} type="button" onClick={() => open('push')} aria-haspopup="dialog">
                <small>{session.push.value ? session.push.value.enabled && session.push.value.subscribed ? '켜짐' : '꺼짐' : ''}</small>
            </MenuItem>}
            <ThemeMenu open={()=>open('theme')}/>
        </MenuList>
        <MenuList as="section">
            <h2>도움말</h2>
            <MenuItem icon={<ShieldCheck aria-hidden/>} label="개인정보 처리방침" onClick={() => location.assign("/privacy")}/>
            <MenuItem icon={<MailOpen aria-hidden/>} label="도장 읽는 법" onClick={() => open('legend')}/>
            {state.pair && <MenuItem icon={<BookOpen aria-hidden/>} label="시작 가이드 다시 보기" onClick={replay}/>}
        </MenuList>
        <MenuList as="article">
            <header>
                <h2>계정</h2>
                <p id="partner-connection">
                    {!state.pair && <span>{state.name || '우리 커플'} </span>}
                    <span>{state.partner?.displayName}님과 연결돼 있어요.</span>
                </p>
            </header>

            <MenuItem icon={<Unlink aria-hidden/>} label={copy.disconnect} showChevron={false} onClick={() => open('disconnect')} aria-describedby="partner-connection"/>
            <MenuItem icon={<LogOut aria-hidden/>} label="로그아웃" showChevron={false} onClick={() => void api.logout()}/>
            <MenuItem icon={<UserRoundMinus aria-hidden/>} label="회원 탈퇴" onClick={() => location.assign("/delete-account")}/>
        </MenuList>
        {sheet === 'pair' && <PairForm session={session} editing onContinue={close}/>}
        {sheet === 'push' && session.push && <PushPanel push={session.push} close={close}/>}
        {sheet === 'theme' && <ThemePanel close={close}/>}
        {sheet === 'profile' && <BottomSheet title={copy.profile} busy={busy} close={close}>
            <form className={styles.stack} onSubmit={event => {
                event.preventDefault()
                void edit(new FormData(event.currentTarget))
            }}>
                <ProfilePhotoPicker current={cropped??state.self?.avatarUrl} initial={state.self?.displayName} onApply={setCropped}/>
                <label>닉네임<Input name="displayName" maxLength={20} required defaultValue={state.self?.displayName}/></label>
                {state.pair?.reviewStyle && <ReviewPreferences initial={state.pair.reviewStyle} disabled={busy}/>}
                <label>내 이메일<Input disabled value={state.self?.email ?? ''}/></label>
                {error && <p role="alert">{error}</p>}
                <BottomCTA><Button type="submit" variant="primary" disabled={busy}>저장하기</Button></BottomCTA>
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
