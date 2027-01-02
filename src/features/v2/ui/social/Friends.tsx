import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { Button, ConfirmActions, InviteCodeInput } from '@/components/ui'
import { useEffect, useState } from 'react'
import { ArrowLeft, Check, MailOpen, Send, UserPlus } from 'lucide-react'
import { InviteCode } from '@/features/invitation/components/InviteCode'
import { InviteActions } from '@/features/invitation/components/InviteActions'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Session } from '../types/ui.types'
import { DuriEmpty } from '../DuriEmpty'
import { SkeletonImage } from '../SkeletonImage'
import { Skeleton } from '../Skeleton'
import { type PublicPair, type Relation, errors } from '../../social/model'
import { useSocial } from './client'
import s from './Social.module.scss'

type Step='friends'|'invite'|'input'|'code'|'preview'|'remove'
type Props={session:Session;received:string;close:()=>void;profile:(p:PublicPair)=>void;update:()=>void}
export function Friends({session,received,close,profile,update}:Props) {
    const [page,step]=useState<Step>(received?'input':'friends')
    const [text,type]=useState(received)
    const [code,setCode]=useState('')
    const [contact,select]=useState<PublicPair>()
    const [people,setPeople]=useState<Relation[]>()
    const [notice,notify]=useState('')
    const [token,load]=useState(0)
    const {run,request,error,setError,busy}=useSocial(session)
    useEffect(()=>{
        let alive=true
        void request('friends').then(r=>{
            if(!alive) return
            if(!r.ok){setError(errors.unavailable);return}
            setCode(r.code||'')
            setPeople(r.people||[])
        })
        return ()=>{alive=false}
    },[request,setError,token])
    useEffect(()=>{
        if (!received) return
        let alive=true
        void request('preview',{code:received}).then(r=>{
            if(!alive)return
            if(!r.ok){setError(errors[r.error||'']||errors.code);return}
            select(r as PublicPair)
            step('preview')
        })
        return ()=>{alive=false}
    },[received,request,setError])
    const go=(next:Step)=>{setError('');notify('');step(next)}
    const generate=()=>void run('invite',{},r=>{setCode(r.code!);go('code')})
    const refresh=()=>{load(n=>n+1);update();go('friends')}
    const back=()=>{if(page==='friends') close();else go(page==='preview'?'input':page==='remove'||page==='invite'?'friends':'invite')}
    const invitation={kind:'friend',code} as const
    const label={friends:'친구 관리',input:'받은 친구 코드 입력',code:'우리 친구 코드',preview:'친구가 될까요?',invite:'친구 커플을 초대해요',remove:'친구를 해제할까요?'}[page]
    const inviteButton=<Button variant="primary" disabled={!people && !error} leftIcon={<UserPlus size={18}/>} onClick={()=>go('invite')}>친구 초대 또는 코드 입력</Button>
    return <BottomSheet pagePath="/app/journal/friends" className={page!=='friends'&&page!=='remove'?s.invite:''}
        title={label} close={close} back={page!=='friends'?'이전':false} onBack={page!=='friends'?back:undefined}
        busy={busy} multiStep={page!=='friends'}>
        {page==='friends'?<>
            <div className={s.friendSections}>
                {(!people || people.some(p=>p.kind==='friend')) && inviteButton}
                {!people && !error && <Skeleton variant="friendList"/>}
                {!people && error && <Button variant="neutral" onClick={()=>{setError('');load(n=>n+1)}}>다시 시도하기</Button>}
                {people && (['friend','follow','block'] as const).map(kind=>{
                    const group=people.filter(p=>p.kind===kind)
                    if (!group.length) return kind==='friend'?<div key={kind} className={s.friendEmpty} data-compact={people.length>0 || undefined}>
                        <DuriEmpty title="아직 친구 커플이 없어요" description="친구를 초대하고 후기를 공유해 보세요." action={inviteButton}/>
                    </div>:null
                    return <section key={kind} className={s.group}><b>{{friend:'내 친구',follow:'팔로잉',block:'차단한 커플'}[kind]} {group.length}</b>
                        {group.map(p=><div className={s.row} key={p.handle}>
                            <Button variant="custom" disabled={kind==='block'} className={s.identity} onClick={()=>profile(p)}>
                                <span>{p.title[0]}</span>{p.title}
                            </Button>
                            <Button variant="neutral" className={s.chip} onClick={()=>{
                                if(kind==='friend'){select(p);go('remove')}
                                else void run(kind==='block'?'unblock':'unfollow',{handle:p.handle},refresh)
                            }}>{{friend:'친구 해제',follow:'팔로우 취소',block:'차단 해제'}[kind]}</Button>
                        </div>)}
                    </section>
                })}
            </div>
        </>:page==='remove'?<ConfirmActions busy={busy} close={back}
            description={`${contact?.title} 커플과 서로 친구에게 공개한 후기를 볼 수 없게 돼요. 팔로우는 유지돼요.`}
            confirmLabel="친구 해제" onConfirm={()=>void run('unfriend',{handle:contact?.handle},refresh)}/>:<>
            <div className={s.letter} data-code={page==='code' || undefined}>
                <SkeletonImage src="/duri/letter.webp" width={146} height={146} alt=""/>
                <strong>{label}</strong>
                {page==='invite' && <p>코드나 초대 링크로 친구를 맺어요.</p>}
                {page==='input' && <>
                    <label htmlFor="friend-code">친구 코드</label>
                    <InviteCodeInput id="friend-code" value={text} maxLength={6} aria-invalid={!!error}
                        onChange={e=>{type(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));setError('')}}/>
                </>}
                {page==='preview' && <><b>{contact?.title}</b><p>{contact?.intro}</p>
                    <p>서로 친구에게 공개한 후기를 볼 수 있어요.<br/>둘만의 기록은 공유되지 않아요.</p></>}
                {page==='code' && <>
                    <InviteCode code={code} label="친구 코드" disabled={busy} notify={notify}/>
                    <small>24시간 안에 한 커플만 쓸 수 있어요.</small>
                </>}
            </div>
            <FixedBottomCTA className={s.actions}>
                {notice && <p role="status">{notice}</p>}
                {page==='invite' && <>
                    <Button variant="primary" leftIcon={<Send size={18}/>} onClick={()=>code?go('code'):generate()}>
                        {code?'우리 친구 코드 보기':'친구 코드 만들기'}</Button>
                    <Button variant="neutral" leftIcon={<MailOpen size={18}/>} onClick={()=>go('input')}>받은 코드 입력하기</Button>
                </>}
                {page==='input' && <Button variant="primary" disabled={text.length!==6}
                    onClick={()=>void run('preview',{code:text},r=>{select(r as PublicPair);go('preview')})}>친구 확인하기</Button>}
                {page==='preview' && <>
                    <Button variant="primary" leftIcon={<Check size={18}/>} onClick={()=>void run('accept',{code:text,handle:contact?.handle},refresh)}>친구 맺기</Button>
                    <Button variant="ghost" onClick={close}>나중에</Button></>}
                {page==='code' && <>
                    <InviteActions invitation={invitation} disabled={busy} notify={notify}
                        cancel={()=>void run('cancel',{},()=>{setCode('');go('invite')})}/>
                </>}
            </FixedBottomCTA>
        </>}
        {error && <p role="alert">{error}</p>}
        {page==='friends' && received && <Button variant="ghost" leftIcon={<ArrowLeft/>} onClick={close}>발견으로</Button>}
    </BottomSheet>
}
