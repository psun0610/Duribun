import { Button } from '@/components/ui/Button'
import { useEffect, useRef, useState } from 'react'
import { Bookmark, X, ChevronRight } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { lookup, type Memory } from './lookup'
import { createOffer } from './offer'
import { labelPending, placeName } from '../utils/places.utils'
import { dayInKorea } from '../utils/journal.utils'
import type { Session } from '../types/ui.types'
import type { Place } from '../../types'
import s from './Memory.module.scss'

type Props={session:Session; places:Place[]; active:boolean; target?:string; show:(id:string)=>void}

export function MemoryHint(props:Props){
    const {coupleId:space,self}=props.session.state
    if (!space || !self || !props.session.api.subscribe) return null
    return <Hint key={[space,self.id,props.target,dayInKorea()].join(':')} {...props} space={space}/>
}

function Hint({session,places,active,target,show,space}:Props & {space:string}){
    const {partner}=session.state
    const [readOffer]=useState(()=>createOffer(lookup,space,target))
    const anchor=useRef<HTMLElement>(null)
    const [value,setValue]=useState<Memory & {revision:number}>()
    const [list,setList]=useState<'story'|'bookmarks'>()
    const [hide,setHide]=useState(false)
    const [confirm,setConfirm]=useState(false)
    const [notice,setNotice]=useState('')
    const start=useRef(0)
    const timer=useRef<number>(0)
    const revision=session.updates?.visited??session.revision
    const last=useRef<AbortController|null>(null)
    const story=value?.revision===revision?value.story:undefined
    const visible=places.filter(p=>p.myRated && p.partnerRated && p.kind==='visited')
    const locate=(id?:string)=>visible.find(p=>p.id===id)
    const actual=locate(target)
    const eligible=!target || actual?.myRating===5 && actual.partnerRating===5
    const ready=active && eligible && !!visible.length
    useEffect(()=>{
        const host=anchor.current?.parentElement
        if (!ready || !host) return
        const epoch=new AbortController()
        last.current=epoch
        let observer:MutationObserver|undefined
        const offer=async()=>{
            if (epoch.signal.aborted) return
            const hidden=host.closest('[hidden]')
            if (hidden){
                observer=new MutationObserver(()=>{observer?.disconnect();void offer()})
                observer.observe(hidden,{attributes:true,attributeFilter:['hidden']})
                return
            }
            const options={once:true,signal:epoch.signal}
            if(document.hidden){
                document.addEventListener('visibilitychange',offer,options)
                return
            }
            const dialog=document.querySelector('dialog[open]')
            if (dialog){
                dialog.addEventListener('close',offer,options)
                return
            }
            const result=await readOffer()
            if (!epoch.signal.aborted)setValue(result && {...result,revision})
        }
        const when=window.setTimeout(offer,500)
        return ()=>{epoch.abort();observer?.disconnect();clearTimeout(when);clearTimeout(timer.current)}
    },[ready,readOffer,revision])
    if (!ready) return null
    const open=async(which:'story'|'bookmarks')=>{
        const epoch=last.current
        const result=await lookup(space,which==='story'?'open':'peek',target ?? story?.id,story?.key)
        if (epoch?.signal.aborted || epoch!==last.current) return
        if (!result || (which==='story' && !result.story)){
            setValue(result && {...result,revision})
            setNotice('기록이 바뀌었어요.')
            return
        }
        setValue(old=>which==='story'?{...result,revision}:{...old,folds:result.folds,revision})
        if (which==='story' && result.story?.id) return show(result.story.id)
        setList(which)
    }
    const perfect=story?.type==='perfect'?locate(story.id):undefined
    const trend=story?.type==='taste' || story?.type==='mood'
    const showStory=!hide && story && (perfect || (trend && story.evidence?.every(row=>!!locate(row.id))))
    const folds=target?[]:value?.folds?.filter(id=>!!locate(id))
    const name=(place:Place)=>labelPending(place)?'장소 확인 중':placeName(place)
    if (!showStory && !folds?.length && !notice) return <aside ref={anchor} hidden/>
    const close=()=>{setHide(true);setConfirm(false)}
    return <aside ref={anchor} className={s.hint} aria-label="두리의 기억">
        {notice && <small role="status">{notice}</small>}
        {showStory && <div>
            <Button variant="neutral" type="button" onPointerDown={e=>{
                start.current=e.clientY
                timer.current=window.setTimeout(()=>setConfirm(true),600)
            }} onPointerCancel={()=>clearTimeout(timer.current)} onPointerLeave={()=>clearTimeout(timer.current)}
            onPointerUp={e=>{clearTimeout(timer.current);if(e.clientY<start.current-28)close()}}
            onClick={()=>{if(!confirm && !hide)void open('story')}}>
                {perfect ? name(perfect)+'에서 둘 다 5점을 줬어요.' :
                    partner?.displayName+'님은 최근 음식점 5곳 중 '+story.count+'곳에서 '+
                    (story.type==='taste'?'분위기보다 맛':'맛보다 분위기')+'에 더 높은 점수를 줬어요.'}
                <ChevronRight size={16}/>
            </Button>
            <Button variant="neutral" type="button" aria-label="이 이야기 그만 보기" onClick={close}><X size={16}/></Button>
        </div>}
        {!!folds?.length && <Button variant="neutral" type="button" onClick={()=>void open('bookmarks')}>
            <Bookmark size={16}/>접어 둔 문장 {folds.length}
        </Button>}
        {confirm && <BottomSheet title="두리의 기억" close={()=>setConfirm(false)}>
            <Button variant="neutral" onClick={close}>이 이야기 그만 보기</Button>
        </BottomSheet>}
        {list && <BottomSheet title={list==='story'?'점수를 남긴 곳':'접어 둔 문장'} close={()=>setList(undefined)}>
            <div className={s.evidence}>
                {(list==='story'?story?.evidence?.filter(r=>story.type==='taste'?r.taste>r.mood:r.mood>r.taste).map(row=>row.id):folds||[])?.map(id=>{
                    const place=locate(id)
                    const scores=story?.evidence?.find(row=>row.id===id)
                    return place && <Button variant="neutral" key={id} type="button" onClick={()=>{setList(undefined);show(id)}}>
                        <span>{name(place)}</span>
                        <small>{list==='story' && scores?'맛 '+scores.taste+' / 분위기 '+scores.mood:'원문 보기'}</small>
                    </Button>
                })}
            </div>
        </BottomSheet>}
    </aside>
}
