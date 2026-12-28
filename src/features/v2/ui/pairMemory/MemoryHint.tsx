import { useEffect, useRef, useState } from 'react'
import { Bookmark, X, ChevronRight } from 'lucide-react'
import { Modal } from '../Modal'
import { lookup, type Memory } from './lookup'
import { dayInKorea } from '../utils/journal.utils'
import type { Session } from '../types/ui.types'
import type { Place } from '../../types'
import s from './Memory.module.scss'

type Props={session:Session; places:Place[]; active:boolean; target?:string; show:(id:string)=>void}

export function MemoryHint({session,places,active,target,show}:Props){
    const {coupleId:space,partner}=session.state
    const [value,setValue]=useState<Memory>()
    const [list,setList]=useState<'story'|'bookmarks'>()
    const [hide,setHide]=useState(false)
    const [confirm,setConfirm]=useState(false)
    const [notice,setNotice]=useState('')
    const start=useRef(0)
    const timer=useRef<number>(0)
    const revision=session.updates?.visited??session.revision
    const last=useRef<AbortController|null>(null)
    const story=value?.story
    const visible=places.filter(p=>p.myRated && p.partnerRated && p.kind==='visited')
    const locate=(id?:string)=>visible.find(p=>p.id===id)
    const actual=locate(target)
    const eligible=!target || actual?.myRating===5 && actual.partnerRating===5
    const today=dayInKorea()
    const ready=active && eligible && !!space && !!session.api.subscribe && !!visible.length
    useEffect(()=>{
        if (!ready || !space) return
        const epoch=new AbortController()
        last.current=epoch
        const offer=async()=>{
            if (epoch.signal.aborted) return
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
            const result=await lookup(space,'offer',target)
            if (!epoch.signal.aborted)setValue(result)
        }
        const when=window.setTimeout(offer,500)
        return ()=>{epoch.abort();clearTimeout(when);clearTimeout(timer.current)}
    },[ready,space,target,revision,today])
    if (!ready || !space) return null
    const open=async(which:'story'|'bookmarks')=>{
        const epoch=last.current
        const result=await lookup(space,which==='story'?'open':'peek',target ?? story?.id,story?.key)
        if (epoch?.signal.aborted || epoch!==last.current) return
        if (!result || (which==='story' && !result.story)){
            setValue(result)
            setNotice('기록이 바뀌었어요.')
            return
        }
        setValue(old=>which==='story'?result:{...old,folds:result.folds})
        if (which==='story' && result.story?.id) return show(result.story.id)
        setList(which)
    }
    const perfect=story?.type==='perfect'?locate(story.id):undefined
    const trend=story?.type==='taste' || story?.type==='mood'
    const showStory=!hide && story && (perfect || (trend && story.evidence?.every(row=>!!locate(row.id))))
    const folds=target?[]:value?.folds?.filter(id=>!!locate(id))
    const name=(place:Place)=>place.live==='loading'?'장소 확인 중':place.name
    if (!showStory && !folds?.length && !notice) return null
    const close=()=>{setHide(true);setConfirm(false)}
    return <aside className={s.hint} aria-label="두리의 기억">
        {notice && <small role="status">{notice}</small>}
        {showStory && <div>
            <button type="button" onPointerDown={e=>{
                start.current=e.clientY
                timer.current=window.setTimeout(()=>setConfirm(true),600)
            }} onPointerCancel={()=>clearTimeout(timer.current)} onPointerLeave={()=>clearTimeout(timer.current)}
            onPointerUp={e=>{clearTimeout(timer.current);if(e.clientY<start.current-28)close()}}
            onClick={()=>{if(!confirm && !hide)void open('story')}}>
                {perfect ? name(perfect)+'에서 둘 다 5점을 줬어요.' :
                    partner?.displayName+'님은 최근 음식점 5곳 중 '+story.count+'곳에서 '+
                    (story.type==='taste'?'분위기보다 맛':'맛보다 분위기')+'에 더 높은 점수를 줬어요.'}
                <ChevronRight size={16}/>
            </button>
            <button type="button" aria-label="이 이야기 그만 보기" onClick={close}><X size={16}/></button>
        </div>}
        {!!folds?.length && <button type="button" onClick={()=>void open('bookmarks')}>
            <Bookmark size={16}/>접어 둔 문장 {folds.length}
        </button>}
        {confirm && <Modal title="두리의 기억" close={()=>setConfirm(false)}>
            <button onClick={close}>이 이야기 그만 보기</button>
        </Modal>}
        {list && <Modal title={list==='story'?'점수를 남긴 곳':'접어 둔 문장'} close={()=>setList(undefined)}>
            <div className={s.evidence}>
                {(list==='story'?story?.evidence?.filter(r=>story.type==='taste'?r.taste>r.mood:r.mood>r.taste).map(row=>row.id):folds||[])?.map(id=>{
                    const place=locate(id)
                    const scores=story?.evidence?.find(row=>row.id===id)
                    return place && <button key={id} type="button" onClick={()=>{setList(undefined);show(id)}}>
                        <span>{name(place)}</span>
                        <small>{list==='story' && scores?'맛 '+scores.taste+' / 분위기 '+scores.mood:'원문 보기'}</small>
                    </button>
                })}
            </div>
        </Modal>}
    </aside>
}
