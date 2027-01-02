import { ErrorState } from '@/components/ui/ErrorState'
import { useEffect, useState } from 'react'
import { Button, Textarea } from '@/components/ui'
import { PencilLine } from 'lucide-react'
import { monthLine } from '../../monthLine'
import type { Session } from '../types/ui.types'
import { DayQuote } from '../days/DayQuote'
import { Skeleton } from '../Skeleton'
import s from './Reports.module.scss'

type Note={line:string;revision:number}
const previewNotes=new WeakMap<Session['api'],Map<string,Note>>()

async function request(session:Session,month:string,edit?:Note) {
    if(process.env.NODE_ENV==='development' && location.pathname==='/dev/v2-qa'){
        const notes=previewNotes.get(session.api) ?? new Map<string,Note>()
        previewNotes.set(session.api,notes)
        const key=[session.state.coupleId,month].join('/')
        if(edit) notes.set(key,{...edit,revision:edit.revision+1})
        return notes.get(key) ?? {line:'',revision:0}
    }
    if(!session.state.coupleId) return null
    return monthLine(session.state.coupleId,month,edit).catch(()=>null)
}

export function MonthLine({session,month,onBusy}:{session:Session;month:string;onBusy:(next:boolean)=>void}) {
    const [note,setNote]=useState<Note|null>()
    const [draft,setDraft]=useState<string>()
    const [error,setError]=useState('')
    const [version,setVersion]=useState(0)
    const [busy,setBusy]=useState(false)
    const [initial]=useState(session)
    useEffect(()=>{
        let active=true
        void request(initial,month).then(result=>{
            if(active) setNote(result==='stale'?null:result)
        })
        return ()=>{active=false}
    },[initial,month,version])
    const submit=async(line:string)=>{
        if(!note || busy) return
        setBusy(true);onBusy(true)
        try{
            const next=await request(session,month,{line,revision:note.revision})
            if(next==='stale'){
                setError('상대가 먼저 수정했어요. 새 글을 확인해 주세요.')
                setVersion(n=>n+1)
                setNote(undefined);setDraft(undefined)
            } else if(!next) setError('저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
            else {setNote(next);setError('');setDraft(undefined)}
        } finally {setBusy(false);onBusy(false)}
    }
    return <section className={s.section}>
        <h3>{Number(month.slice(5))}월의 한 줄</h3>
        {note===undefined ? <Skeleton variant="action"/> : !note ?
            <ErrorState compact message="이달의 한 줄을 불러오지 못했어요." retry={()=>setVersion(n=>n+1)} label="다시 불러오기"/>
            : draft===undefined ? <Button variant="custom" className={s.note}
                onClick={()=>{setDraft(note.line);setError('')}} aria-label={note.line?'이달의 한 줄 수정':'이달의 한 줄 남기기'}>
                {note.line ? <DayQuote>{note.line}</DayQuote> : '한 달을 한 문장으로 남겨 볼까요?'}<PencilLine size={18}/>
            </Button> : <form onSubmit={e=>{e.preventDefault();void submit(draft.trim())}}>
                <Textarea aria-label="이달의 한 줄" rows={2} maxLength={150} value={draft}
                    onChange={e=>setDraft(e.target.value)} disabled={busy}/>
                <div className={s.edit}>
                    <Button variant="neutral" disabled={busy} onClick={()=>{setDraft(undefined);setError('')}}>취소</Button>
                    {note.line && <Button variant="neutral" disabled={busy} onClick={()=>void submit('')}>지우기</Button>}
                    <Button type="submit" isLoading={busy} disabled={!draft.trim()}>저장</Button>
                </div>
            </form>}
        {error && <p role="alert">{error}</p>}
    </section>
}
