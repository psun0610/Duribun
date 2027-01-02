import { BottomCTA } from '@/components/ui/BottomCTA'
import { ScopePicker } from './ScopePicker'
import { useCallback, useEffect, useState } from 'react'
import { Button, Checkbox, Input, Textarea } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { type Options, type Reply, scopes, permissions, errors } from '../../social/model'
import { PendingBody } from '../PageLoading'
import { Skeleton } from '../Skeleton'
import type { Session } from '../types/ui.types'
import { useSocial } from './client'
import { PublicContent } from './Feed'
import s from './Social.module.scss'

type Props={session:Session;close:()=>void;placeId?:string}
export function Settings({session,close,placeId}:Props) {
    const [data,set]=useState<Options>()
    const [original,setOriginal]=useState<Options>()
    const [profile,setProfile]=useState(false)
    const [fetchId,retry]=useState(0)
    const {busy,request,run,error,setError}=useSocial(session)
    const accept=useCallback((reply:Reply)=>{
        if (!reply.ok) setError(errors[reply.error||''] || errors.unavailable)
        else {set(reply as Options);setOriginal(reply as Options)}
    },[setError])
    useEffect(()=>{
        let alive=true
        void request('settings',{entry:placeId,inspect:!!placeId}).then(r=>{if(alive)accept(r)})
        return ()=>{alive=false}
    },[request,placeId,fetchId,accept])
    const level=data?data.manual || data.excluded?0:placeId && data.complete?
        (data.publishedScope??0):Math.min(data.scope,data.partner):0
    const mask=data?placeId && data.complete?(data.publishedFields??0):data.fields & data.partnerFields:0
    const preview=data?.projection && level>0 && mask>0?data.projection:undefined
    const confirm=()=>{
        if(!data)return
        if (profile) void run('profile',{title:data.title.trim(),intro:data.intro.trim()},()=>setProfile(false))
        else if(placeId) void run('exclude',{entry:placeId,excluded:data.excluded},close)
        else void run('configure',{scope:data.scope,fields:data.fields},close)
    }
    return <BottomSheet pagePath={placeId?undefined:"/app/journal/sharing"} title={profile?'공개 프로필':placeId?'추천 카드 미리보기':'추천 공유 설정'} close={close} back={profile}
        preventRefresh={!!data && original!==data} onBack={profile?()=>setProfile(false):undefined} busy={busy}>
        {!data && !error && (placeId?<Skeleton variant="results"/>:<PendingBody variant="sharing"/>)}
        {data && <div className={s.settings}>
            {profile?<><label>공개 커플명<Input value={data.title} maxLength={24}
                onChange={e=>set({...data,title:e.target.value})}/></label>
                <label>커플 소개<Textarea rows={2} value={data.intro} maxLength={80}
                    onChange={e=>set({...data,intro:e.target.value})}/></label></>:<>
            {!placeId && <><div className={s.row}><strong>내 후기를 활용한 추천</strong>
                <Button variant="ghost" className={s.profileLink} onClick={()=>setProfile(true)}>공개 프로필 수정</Button></div>
                <ScopePicker value={data.scope} change={scope=>set({...data,scope})}/>
                <div className={s.row}><strong>상대가 허용한 범위</strong><b>{scopes[data.partner]}</b></div></>}
            {placeId && <strong>{preview?.name || data.placeTitle}</strong>}
            <div className={s.notice}>
                <b>{scopes[data.excluded || !mask?0:level]}</b>
                <p>{!placeId?'둘이 허용한 더 좁은 범위로 동의 후 새로 완성한 후기만 공유해요.':
                    data.manual?'직접 등록한 장소는 우리만 볼 수 있어요.':
                    data.complete&&!data.publishedScope?'이미 작성한 비공개 후기는 새로 공개하지 않아요.':
                    data.excluded?'저장하면 이 후기가 발견에 보이지 않아요.':
                    !data.complete?'둘 다 후기를 남기면 공개 가능한 항목을 확인할 수 있어요.':
                    !preview?'지금은 이 후기를 발견에서 볼 수 없어요.':'공유에서 제외하면 이미 공유된 추천도 내려가요.'}</p>
            </div>
            {preview && <PublicContent post={preview} space={session.state.coupleId||''}/>}
            {placeId?(!data.manual && (!data.complete||!!data.publishedScope) && <label className={s.option}>이 후기는 공유에서 제외
                <Checkbox checked={data.excluded} onChange={e=>set({...data,excluded:e.target.checked})}/></label>):<>
                <strong>공유할 정보</strong>
                <div>{permissions.map((name,i)=><label key={name} className={s.option}>{name}
                    <Checkbox checked={!!(data.fields & (1<<i))}
                        onChange={()=>set({...data,fields:data.fields ^ (1<<i)})}/></label>)}</div>
                <small>비공개 사진과 날짜, 동선, 메모는 공유하지 않아요. 한 줄 후기는 작성자가 따로 허용한 문장만 보여요.</small>
            </>}
            </>}
        </div>}
        {error && <p role="alert">{error}</p>}
        <BottomCTA fixed={!placeId} className={s.bottom}>
            {data && placeId && (data.manual || data.complete && !data.publishedScope)?
                <Button variant="primary" onClick={close}>확인</Button>:data?<Button variant="primary" isLoading={busy} disabled={profile&&!data.title.trim()} onClick={confirm}>
                {profile?'프로필 저장':'설정 저장'}</Button>:error?<Button variant="neutral" onClick={()=>{setError('');retry(n=>n+1)}}>다시 시도하기</Button>:null}
        </BottomCTA>
    </BottomSheet>
}
