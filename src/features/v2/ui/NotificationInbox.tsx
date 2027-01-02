import { ErrorState } from '@/components/ui/ErrorState'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { PushItem } from '../pushClient'
import { Bell, BookOpen, CalendarHeart, Camera, Heart, Link2, MapPinPlus, PenLine, Unlink, UserRoundPen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PUSH_COPY } from './const/push.const'
import { Skeleton } from '@/components/ui/Skeleton'
import { DuriEmpty } from './DuriEmpty'
import type { PlaceList, Session, Target } from './types/ui.types'
import { type InboxMeta, inboxKinds, inboxPreview, inboxRows, notificationTime } from './utils/push.utils'
import s from './Push.module.scss'

export function NotificationBell({session,open}:{session:Session;open:()=>void}) {
    const count=session.push?.value?.unread.filter(item=>inboxKinds.some(kind=>kind===item.kind)).length
    return <Button size="icon" variant="neutral" type="button" className={s.bell} aria-haspopup="dialog"
        aria-label={count ? '알림, 읽지 않은 알림 '+count+'건' : '알림'} onClick={open}>
        <Bell size={21} aria-hidden/>
        {!!count && <span className={s.reviewDot} aria-hidden/>}
    </Button>
}

type Notification = PushItem & InboxMeta & {read:boolean;createdAt:string;expiresAt:string|null}

function useInbox(session:Session) {
    const space=session.state.coupleId
    const enabled=!!session.push && !!session.api.subscribe
    const [history,setHistory]=useState<Notification[]>()
    const [error,setError]=useState(false)
    const sequence=useRef(0)
    const refresh=useCallback(async()=>{
        if(!enabled || !space)return
        const token=++sequence.current
        try {
            const {data,error}=await createBrowserSupabaseClient().rpc('notification_inbox',{p_space:space})
            if(token!==sequence.current)return
            if(error || !Array.isArray(data))throw new Error('inbox')
            setHistory(data as Notification[])
            setError(false)
        } catch {
            if(token===sequence.current)setError(true)
        }
    },[enabled,space])
    useEffect(()=>{
        const timer=window.setTimeout(()=>void refresh(),0)
        const resume=()=>{if(!document.hidden)void refresh()}
        document.addEventListener('visibilitychange',resume)
        return ()=>{window.clearTimeout(timer);document.removeEventListener('visibilitychange',resume)}
    },[refresh])
    useEffect(()=>{
        const next=Math.min(...(history??[]).flatMap(item=>item.expiresAt?[Date.parse(item.expiresAt)]:[]))
        if(!Number.isFinite(next))return
        const timer=setTimeout(()=>setHistory(current=>current?.filter(item=>!item.expiresAt || Date.parse(item.expiresAt)>Date.now())),Math.max(0,next-Date.now())+10)
        return ()=>clearTimeout(timer)
    },[history])
    return {history,error,refresh,pending:enabled && !!space && !history && !error}
}

interface Props {
    session:Session
    visits:PlaceList
    picks:PlaceList
    detail:(target:Target)=>void
    couple:()=>void
    close:()=>void
}

export function NotificationInbox({session,visits,picks,detail,couple,close}:Props) {
    const {push}=session
    const reload=push?.reload
    const unread=push?.value?.unread
    const {history,error,refresh,pending}=useInbox(session)
    const items=history??unread
    const events=useMemo(()=>new Map(history?.map(item=>[item.id,item])),[history])
    const [now,setNow]=useState(Date.now)
    useEffect(()=>{
        const update=()=>setNow(Date.now())
        const timer=window.setInterval(update,15000)
        document.addEventListener('visibilitychange',update)
        return ()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',update)}
    },[])
    const screens=push?.screens
    useEffect(()=>{void reload?.()},[reload])
    const rows=useMemo(()=>inboxRows(items,visits.places,picks.places),[items,visits.places,picks.places])
    const required:PlaceList[]=[]
    if(items?.some(item=>item.kind===2 || item.kind===3)) required.push(visits)
    if(items?.some(item=>item.kind===1 || item.kind===5)) required.push(picks)
    const failed=error || push?.error===PUSH_COPY.loadError || required.some(list=>list.result && !list.result.ok)
    const loading=!failed && (pending || (push && !unread) || required.some(list=>!list.result))
    const partner=session.state.partner?.displayName || '상대'
    const icons={1:Heart,2:PenLine,3:BookOpen,5:MapPinPlus,6:CalendarHeart,7:Link2,8:Camera,9:UserRoundPen,10:CalendarHeart} as const
    useEffect(()=>{
        if(!document.hidden && !failed)screens?.exposeNotifications(rows.map(row=>row.id),history)
    },[screens,rows,failed,history])
    return <BottomSheet title="알림" className={s.batch} close={close}>
        {rows.map(({id,kind,subject})=>{
            const event=events.get(id)
            const Icon=kind===7 && event?.revision===1 ? Unlink : icons[kind]
            const stamp=notificationTime(event?.createdAt,now)
            const preview=inboxPreview({id,kind,subject},partner,event,now)
            return <Button key={id} variant="custom" className={s.notification} type="button"
                onClick={()=>subject ? detail({id:subject.id,write:kind===2,fromPush:true}) : couple()}>
                <span><Icon size={19} aria-hidden/>{!event?.read && <span className={s.inboxDot} role="img" aria-label="읽지 않음"/>}</span>
                <span className={s.preview}>
                    <span>{preview.line.map((part,i)=>typeof part==='string'?part:<strong key={i}>{part.bold}</strong>)}</span>
                    {preview.quote && <small>“{preview.quote}”</small>}
                </span>
                {stamp && <time dateTime={event?.createdAt}>{stamp}</time>}
            </Button>
        })}
        {loading && !rows.length && <div className={s.waiting} role="status" aria-label="알림 불러오는 중">
            {[true,false,true].map((two,i)=><div className={s.notification} key={i}>
                <Skeleton className={s.iconBone}/>
                <span className={s.lines}><Skeleton/>{two && <Skeleton/>}</span>
                <Skeleton className={s.timeBone}/>
            </div>)}
        </div>}
        {failed && <ErrorState compact={rows.length>0}
            message={rows.length?'일부 알림을 불러오지 못했어요.':'알림을 불러오지 못했어요.'}
            label="다시 불러오기" retry={async()=>{
                await Promise.all([refresh(),reload?.(),...required.filter(list=>!list.result?.ok).map(list=>list.reload())])
            }}/>}
        {!failed && !loading && !rows.length && <div role="status" className={s.caughtUp}>
            <DuriEmpty title="아직 알림이 없어요" description="새로운 소식이 생기면 여기에 알려드릴게요."/>
        </div>}
        {!loading && !failed && !!rows.length && <p className={s.retention}>읽은 알림은 14일 동안 보관해요.</p>}
    </BottomSheet>
}
