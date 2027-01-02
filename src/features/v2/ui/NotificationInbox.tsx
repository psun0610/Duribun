import { ErrorState } from '@/components/ui/ErrorState'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { PushItem } from '../pushClient'
import { Bell, BookOpen, CalendarHeart, CheckCheck, ChevronRight, Heart, Link2, MapPinPlus, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { PUSH_COPY } from './const/push.const'
import { Skeleton } from './Skeleton'
import type { PlaceList, Session, Target } from './types/ui.types'
import { inboxKinds, inboxRows } from './utils/push.utils'
import { placeName } from './utils/places.utils'
import s from './Push.module.scss'

export function NotificationBell({session,open}:{session:Session;open:()=>void}) {
    const count=session.push?.value?.unread.filter(item=>inboxKinds.some(kind=>kind===item.kind)).length
    return <Button size="icon" variant="neutral" type="button" className={s.bell} aria-haspopup="dialog"
        aria-label={count ? '알림, 읽지 않은 알림 '+count+'건' : '알림'} onClick={open}>
        <Bell size={21} aria-hidden/>
        {!!count && <span className={s.reviewDot} aria-hidden/>}
    </Button>
}

type Notification = PushItem & {read:boolean;createdAt:string;expiresAt:string|null}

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
    const read=useMemo(()=>new Set(history?.filter(item=>item.read).map(item=>item.id)),[history])
    const screens=push?.screens
    useEffect(()=>{void reload?.()},[reload])
    const rows=useMemo(()=>inboxRows(items,visits.places,picks.places),[items,visits.places,picks.places])
    const required:PlaceList[]=[]
    if(items?.some(item=>item.kind===2 || item.kind===3)) required.push(visits)
    if(items?.some(item=>item.kind===1 || item.kind===5)) required.push(picks)
    const failed=error || push?.error===PUSH_COPY.loadError || required.some(list=>list.result && !list.result.ok)
    const loading=!failed && (pending || (push && !unread) || required.some(list=>!list.result))
    const partner=session.state.partner?.displayName || '상대'
    const labels={
        1:[Heart,'둘 다 PICK했어요'],
        2:[PenLine,partner+'님이 먼저 후기를 남겼어요'],
        3:[BookOpen,'두 사람의 후기가 열렸어요'],
        5:[MapPinPlus,partner+'님이 데이트 픽을 추가했어요'],
        6:[CalendarHeart,'우리 기념일을 확인해 보세요'],
        7:[Link2,'커플 연결 상태가 바뀌었어요'],
    } as const
    useEffect(()=>{
        if(!document.hidden && !failed)screens?.exposeNotifications(rows.map(row=>row.id))
    },[screens,rows,failed])
    return <BottomSheet title="알림" className={s.batch} close={close}>
        {rows.map(({id,kind,subject})=>{
            const [Icon,label]=labels[kind]
            const name=subject ? subject.live==='loading' && !subject.userPlaceName ? '장소 상세 보기' : placeName(subject) : '커플 정보'
            return <Button key={id} variant="custom" className={s.notification} type="button"
                onClick={()=>subject ? detail({id:subject.id,write:kind===2,fromPush:true}) : couple()}>
                <span><Icon size={19} aria-hidden/></span>
                <span><strong>{label}{!read.has(id) && <span className={s.inboxDot} role="img" aria-label="읽지 않음"/>}</strong><small>{name}</small></span>
                <ChevronRight size={17} aria-hidden/>
            </Button>
        })}
        {loading && <Skeleton variant="list"/>}
        {failed && <ErrorState compact={rows.length>0}
            message={rows.length?'일부 알림을 불러오지 못했어요.':'알림을 불러오지 못했어요.'}
            label="다시 불러오기" retry={async()=>{
                await Promise.all([refresh(),reload?.(),...required.filter(list=>!list.result?.ok).map(list=>list.reload())])
            }}/>}
        {!failed && !loading && !rows.length && <p role="status" className={s.caughtUp}>
            <CheckCheck size={31} aria-hidden/>새로운 알림이 없어요
        </p>}
        {!loading && !failed && !!rows.length && <p className={s.retention}>읽은 알림은 14일 동안 보관해요.</p>}
    </BottomSheet>
}
