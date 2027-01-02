'use client'
import { DiscoverCardsLoading } from './DiscoverCardsLoading'
import { DiscoverHeader } from './DiscoverHeader'
import { Button, ConfirmActions, ErrorState, MenuItem, MenuList } from '@/components/ui'
import { entryPath } from '../hooks/pagePath'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Ban, EyeOff, Flag, Unlink } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { type Command, type Post, type PublicPair, errors } from '../../social/model'
import { DuriEmpty } from '../DuriEmpty'
import { Skeleton } from '../Skeleton'
import type { Session } from '../types/ui.types'
import { useSocial } from './client'
import { AddPick, FeedItem, FilterPanel, More, Photo, PublicDetail, filtered, initial } from './Feed'
import { Friends } from './Friends'
import { Settings } from './Settings'
import s from './Social.module.scss'

type Props={session:Session;active:boolean;mine?:boolean;initialFriends?:boolean}
type Dialog='saved'|'friends'|'filter'|'profile'|'detail'|'pick'|'menu'|'block'|'withdraw'|'report'

export function Discover(props:Props) {
    const {self,coupleId,status}=props.session.state
    return <DiscoverFeed key={JSON.stringify([self?.id,coupleId,status])} {...props}/>
}

function DiscoverFeed({session,active,mine=false,initialFriends=false}:Props) {
    const {request,run,busy,error,setError}=useSocial(session)
    const [rows,setRows]=useState<Post[]>([])
    const [dialog,show]=useState<Dialog|undefined>(()=>!mine && (initialFriends||entryPath()==='friends'||location.pathname==='/app/friends')?'friends':undefined)
    const [person,setPerson]=useState<PublicPair>()
    const [selected,choose]=useState<string>()
    const [text,query]=useState('')
    const [filter,apply]=useState(initial)
    const [loading,pending]=useState(true)
    const [more,setMore]=useState(false)
    const [received,setReceived]=useState('')
    const [status,notify]=useState('')
    const [revision,update]=useState(0)
    const [failed,fail]=useState(false)
    const [visible,mark]=useState(true)
    const requestId=useRef(0)
    const cursor=useRef(0)
    const lock=useRef(false)
    const space=session.state.coupleId||''
    const post=rows.find(p=>p.id===selected)
    const result=filtered(rows,text,filter)
    const bookmark=(p:Post)=>open(p,'pick')
    const filterCount=Object.entries(initial).filter(([key,value])=>filter[key as keyof typeof initial]!==value).length
    const list=person?rows.filter(p=>p.handle===person.handle):[]
    const promote=()=>update(n=>n+1)
    const close=()=>{show(undefined);setError('');setReceived('')}
    const profile=(who:PublicPair)=>{setPerson(who);show('profile')}
    const open=(post:Post,page:Dialog)=>{choose(post.id);show(page);notify('');setError('')}
    const fetchPage=useCallback(async(append:boolean)=>{
        if (append && lock.current) return
        const current=++requestId.current
        lock.current=true
        pending(true)
        fail(false)
        const offset=append?cursor.current:0
        const response=await request('feed',{offset,mine})
        if (current!==requestId.current) return
        lock.current=false
        pending(false)
        if (!response.ok) {
            setRows([])
            setMore(false)
            fail(true)
            return
        }
        const batch=response.cards||[]
        cursor.current=offset+6
        setRows(prev=>append?[...prev,...batch.filter(row=>!prev.some(p=>p.id===row.id))]:batch)
        setMore(!!response.more)
    },[request,mine])
    useEffect(()=>{
        const change=()=>mark(!document.hidden)
        document.addEventListener('visibilitychange',change)
        return ()=>document.removeEventListener('visibilitychange',change)
    },[])
    useEffect(()=>{
        const requestSequence=requestId
        const timer=window.setTimeout(()=>{
            if (!active||!visible) { setRows([]); pending(true); return }
            void fetchPage(false)
        },0)
        return ()=>{window.clearTimeout(timer);requestSequence.current++;lock.current=false}
    },[active,visible,fetchPage,revision])
    useEffect(()=>{
        if (mine||!active) return
        const url=new URL(location.href)
        if (!url.pathname.endsWith('/friends')&&!url.searchParams.has('friendInvite')&&!url.searchParams.has('friends')) return
        const timer=window.setTimeout(()=>{
            setReceived((url.searchParams.get('friendInvite')||'').toUpperCase().slice(0,6))
            show('friends')
            url.searchParams.delete('friendInvite')
            url.searchParams.delete('friends')
            if (url.pathname.endsWith('/friends')) url.pathname='/app/explore'
            history.replaceState(history.state,'',url)
        },0)
        return ()=>window.clearTimeout(timer)
    },[active,mine])
    const next=useCallback(()=>void fetchPage(true),[fetchPage])
    const relation=(p:PublicPair,action:Command)=>{
        void run(action,{handle:p.handle},()=>{
            if(action==='block') {
                setRows(all=>all.filter(row=>row.handle!==p.handle))
                close()
            } else setRows(all=>all.map(row=>row.handle===p.handle ? {...row,
                following:action==='follow',followers:Math.max(0,row.followers+(action==='follow'?1:-1))}:row))
        })
    }
    const follow=(p:Post)=>relation(p,p.following?'unfollow':'follow')
    const hide=(action:'hide'|'report'|'withdraw')=>{
        if(post)void run(action,{post:post.id},()=>{
            setRows(all=>all.filter(row=>row.id!==post.id));close()
            notify(action==='report'?'신고를 접수했어요.':action==='withdraw'?'공유를 중단했어요.':'이 후기를 숨겼어요.')
        })
    }
    if(!active||!visible) return null
    return <section className={s.panel} aria-label={mine?'우리가 공유한 후기':'발견'}>
        <DiscoverHeader mine={mine} text={text} query={query} show={show} filterCount={filterCount}/>
        {status && <p role="status">{status}</p>}
        {error && !dialog && <p role="alert">{error}</p>}
        {result.map(p=><FeedItem post={p} space={space} key={p.id} detail={()=>open(p,'detail')} profile={()=>profile(p)}
            pick={()=>bookmark(p)} follow={()=>follow(p)} menu={()=>open(p,'menu')}/>)}
        {loading && <DiscoverCardsLoading mine={mine}/>}
        {!loading && !failed && !more && !result.length && <div className={s.empty}><DuriEmpty description={rows.length?'조건에 맞는 후기가 없어요.':
            mine?'아직 공유한 후기가 없어요.':'아직 볼 수 있는 추천이 없어요.'}/></div>}
        {!loading && more && (result.length?<More next={next}/>:<Button variant="neutral" onClick={next}>추천 더 보기</Button>)}
        {failed && <div className={s.group}><ErrorState message={errors.unavailable} variant="neutral" retry={promote} label="다시 시도하기"/></div>}
        {dialog==='friends' && <Friends session={session} received={received} close={close} profile={profile} update={promote}/>}
        {dialog==='filter' && <FilterPanel text={text} items={rows} current={filter} close={close} next={more?next:undefined} loading={loading} apply={value=>{apply(value);close()}}/>}
        {dialog==='profile' && person && <Profile key={person.handle} session={session} person={person}
            posts={list} close={close} follow={follow} detail={p=>{setRows(prev=>prev.some(v=>v.id===p.id)?prev:[...prev,p]);open(p,'detail')}}/>}
        {post && dialog==='detail' && <PublicDetail post={post} space={space} close={close} pick={()=>bookmark(post)}/>}
        {post && dialog==='pick' && <AddPick close={close} busy={busy} error={error} save={(label,area)=>{
            void run('pick',{post:post.id,label,area},()=>{
                setRows(all=>all.map(row=>row.id===post.id?{...row,saved:true}:row))
                session.refresh()
                close()
                notify('데이트 픽에 담았어요.')
            })
        }}/>}
        {post && (dialog==='menu'||dialog==='withdraw'||dialog==='report'||dialog==='block') && <BottomSheet
            title={dialog==='menu'?post.title:dialog==='withdraw'?'공유를 중단할까요?':dialog==='report'?'이 후기를 신고할까요?':'이 커플을 차단할까요?'}
            close={close} busy={busy}>
            {dialog==='menu'?<MenuList>
                {post.mine ? <MenuItem icon={<Unlink aria-hidden/>} label="공유 중단" showChevron={false} onClick={()=>show('withdraw')}/> : <>
                    <MenuItem icon={<EyeOff aria-hidden/>} label="이 후기 숨기기" showChevron={false} onClick={()=>hide('hide')}/>
                    <MenuItem icon={<Ban aria-hidden/>} label="커플 차단" showChevron={false} onClick={()=>show('block')}/>
                    <MenuItem icon={<Flag aria-hidden/>} label="신고" showChevron={false} onClick={()=>show('report')}/>
                </>}
            </MenuList>:<ConfirmActions
            description={dialog==='withdraw'?'우리의 기록은 그대로 남아요.':dialog==='block'?'친구와 팔로우 관계가 모두 해제되고 서로의 글이 보이지 않아요.':'신고한 후기는 목록에서 숨겨져요.'}
            close={close} busy={busy}
            confirmLabel={dialog==='block'?'차단':dialog==='withdraw'?'공유 중단':'신고'}
            onConfirm={()=>dialog==='block'?relation(post,'block'):hide(dialog)}/>}
            {error && <p role="alert">{error}</p>}
        </BottomSheet>}
    </section>
}

function Profile({session,person,posts,close,follow,detail}:{session:Session;person:PublicPair;posts:Post[];close:()=>void;follow:(p:Post)=>void;detail:(p:Post)=>void}) {
    const {request}=useSocial(session)
    const [extra,set]=useState<Post[]>()
    const [failed,fail]=useState(false)
    const [offset,page]=useState(0)
    const [more,setMore]=useState(false)
    const [loading,pending]=useState(true)
    const [attempt,retry]=useState(0)
    const mine=!!posts[0]?.mine
    useEffect(()=>{
        let alive=true
        void request('feed',{handle:person.handle,mine,offset}).then(r=>{
            if(!alive)return
            const batch=r.cards||[]
            set(previous=>!previous || !offset ? batch : [...previous,...batch.filter(p=>!previous.some(old=>old.id===p.id))])
            setMore(!!r.more)
            pending(false)
            fail(!r.ok)
        })
        return ()=>{alive=false}
    },[request,person.handle,mine,offset,attempt])
    const rows=extra||posts
    const head=rows.length?(posts.find(p=>p.id===rows[0].id)||rows[0]):undefined
    return <BottomSheet title={person.title} close={close}>
        {person.intro && <p>{person.intro}</p>}
        {head && <><div className={s.row}><b>게시물 {head.count}</b><b>팔로워 {head.followers}</b><b>팔로잉 {head.follows}</b></div>
            {!head.mine && <Button variant="neutral" onClick={()=>follow(head)}>{head.following?'팔로우 취소':'팔로우'}</Button>}</>}
        {!extra && !posts.length && <Skeleton variant="album"/>}
        {failed && <><ErrorState message={errors.unavailable} variant="neutral" retry={()=>{fail(false);pending(true);retry(n=>n+1)}} label="다시 시도하기"/></>}
        {!failed && !loading && !more && extra && !extra.length && <p>아직 볼 수 있는 추천이 없어요.</p>}
        <div className={s.grid}>{rows.map(p=><Button key={p.id} variant="custom" aria-label={p.name}
            onClick={()=>detail(p)}><Photo space={session.state.coupleId||''} post={p}/></Button>)}</div>
        {more && <Button variant="neutral" isLoading={loading} onClick={()=>{pending(true);page(n=>n+6)}}>게시물 더 보기</Button>}
    </BottomSheet>
}

export function Sharing({session,close,placeId,sharedList}:{session:Session;close:()=>void;placeId?:string;sharedList?:boolean}) {
    return sharedList?<BottomSheet title="우리가 공유한 후기" close={close}><Discover session={session} active mine/></BottomSheet>:
        <Settings key={placeId} session={session} close={close} placeId={placeId}/>
}

type Source={label?:string; failed:boolean}
const sources=new WeakMap<Session['api'],{scope:string;entries:Map<string,Promise<Source>>}>()

export function PickSource({session,placeId,enabled=true,showLoading=true}:{session:Session;placeId:string;enabled?:boolean;showLoading?:boolean}) {
    const {request}=useSocial(session)
    const {api,state,revision}=session
    const scope=JSON.stringify([state.self?.id,state.coupleId,revision])
    const key=JSON.stringify([scope,placeId])
    const [by,set]=useState<{key:string;api:Session['api'];value:Source}>()
    const current=by?.key===key && by.api===api ? by.value : undefined
    useEffect(()=>{
        if(!enabled || current)return
        let alive=true
        let cache=sources.get(api)
        if(cache?.scope!==scope){
            cache={scope,entries:new Map()}
            sources.set(api,cache)
        }
        const {entries}=cache
        let pending=entries.get(placeId)
        if(!pending){
            pending=request('source',{entry:placeId}).then(r=>({label:r.ok?r.source:undefined,failed:!r.ok}),()=>({failed:true}))
            entries.set(placeId,pending)
        }
        void pending.then(value=>{
            if(value.failed && entries.get(placeId)===pending)entries.delete(placeId)
            if(alive)set({key,api,value})
        })
        return ()=>{alive=false}
    },[enabled,request,placeId,scope,key,api,current])
    if(!enabled)return null
    if(!current)return showLoading?<small aria-busy="true"><Skeleton variant="action" label="추천 출처 불러오는 중"/></small>:null
    if(current.failed)return <Button variant="ghost" onClick={()=>set(undefined)}>추천 출처 다시 확인</Button>
    return current.label?<small>{current.label} 커플의 추천</small>:null
}
