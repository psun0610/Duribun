import { Bookmark, RefreshCw } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { Button, MenuItem, MenuList } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Skeleton } from '@/components/ui/Skeleton'
import { createBrowserSupabaseClient } from '@/lib/supabase/browser'
import type { Session } from '../types/ui.types'
import type { Place } from '../../types'
import { uniquePlaces } from '../days/utils/day.utils'
import { placeName } from '../utils/places.utils'
import { venueKey } from '../utils/venueScores'
import { bookmarkStore } from './bookmarkStore'
import s from './VenueBookmark.module.scss'

const empty=()=>undefined
const idle=()=>empty

export function useVenueBookmarks(session:Session){
    const {coupleId:space,self}=session.state
    const store=space && self && session.api.subscribe ? bookmarkStore(session.commits??session.api,self.id,space,async(id,saved)=>{
        const {data,error}=await createBrowserSupabaseClient().rpc('venue_bookmarks',{
            p_space:space,p_target:id??null,p_saved:saved??null
        })
        return !error && Array.isArray(data)?data as string[]:null
    }):undefined
    const state=useSyncExternalStore(store?.subscribe??idle,store?.get??empty,empty)
    useEffect(()=>{store?.load()},[store])
    return {...state,store}
}

type Props={session:Session;places:Place[];photo?:boolean}
export function VenueBookmark({session,places,photo}:Props){
    const {ids,store,busy,failed}=useVenueBookmarks(session)
    const [choose,setChoose]=useState(false)
    const rows=uniquePlaces(places)
    if(!store || !rows.length || rows[0].kind==='legacy')return null
    const one=rows[0]
    const multiple=rows.length>1
    const saved=rows.some(p=>ids?.has(venueKey(p)))
    const retry=!ids && failed==='read'
    const label=retry?'북마크 다시 불러오기':multiple?'북마크할 장소 선택':placeName(one)+' 북마크'
    return <>
        <Button type="button" size="icon" variant="ghost" className={photo?s.photo:s.action}
            aria-label={label} aria-pressed={multiple||!ids?undefined:saved} aria-haspopup={multiple?'dialog':undefined}
            disabled={!!busy || (!ids && !retry)} onClick={()=>{
                if(retry)store.load()
                else if(multiple)setChoose(true)
                else store.toggle(one.id,venueKey(one))
            }}>
            <span data-saved={saved}>
                {retry?<RefreshCw aria-hidden/>:!ids?<Skeleton className={s.loading}/>:<Bookmark aria-hidden fill={saved?'currentColor':'none'}/>}
            </span>
        </Button>
        {!multiple && failed===venueKey(one) && <span role="alert" className={s.error}>북마크 변경 실패 · 다시 눌러 주세요</span>}
        {choose && <BottomSheet title="장소 북마크" close={()=>setChoose(false)}>
            <MenuList>{rows.map(p=>{
                const active=!!ids?.has(venueKey(p))
                return <MenuItem key={p.id} label={placeName(p)} aria-pressed={active} disabled={!!busy} showChevron={false}
                    icon={<Bookmark aria-hidden className={active?s.saved:undefined} fill={active?'currentColor':'none'}/>}
                    onClick={()=>store.toggle(p.id,venueKey(p))}/>
            })}</MenuList>
            {failed && <p role="alert">북마크를 변경하지 못했어요. 다시 시도해 주세요.</p>}
        </BottomSheet>}
    </>
}

export function BookmarkedPlaces({session,places,pending,close,show}:Props & {pending:boolean;close:()=>void;show:(id:string)=>void}){
    const {ids,store,failed}=useVenueBookmarks(session)
    const byId=new Map(uniquePlaces(places).map(p=>[venueKey(p),p]))
    const rows=Array.from(ids??[]).map(id=>byId.get(id)).filter(p=>!!p)
    return <BottomSheet title="북마크한 장소" close={close}>
        {failed==='read'?<Button variant="neutral" onClick={store?.load}>북마크 다시 불러오기</Button>
        :(!ids || pending) && !rows.length?<Skeleton className={s.pending} label="북마크 불러오는 중"/>
        :!rows.length?<p>장소 상세 상단의 북마크를 누르면 여기에 모여요.</p>
        :<MenuList>{rows.map(p=><MenuItem key={p.id} icon={<Bookmark aria-hidden className={s.saved} fill="currentColor"/>}
            label={placeName(p)} onClick={()=>show(p.id)}><small>{p.kind==='visited'?'다녀온 곳':'데이트 픽'}</small></MenuItem>)}</MenuList>}
    </BottomSheet>
}
