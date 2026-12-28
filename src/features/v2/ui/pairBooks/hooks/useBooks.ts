import { useCallback, useEffect, useRef, useState } from 'react'
import type { PairBooksProps, Snapshot, Panel, Moment } from '../types/books.types'
import { getSnapshot, sessionUrl, updateBooks, BookError, blank } from '../utils/bookData'

export function useBooks({session, onPanel, stale, notify}:PairBooksProps) {
    const state=session.state
    const url=sessionUrl(state.self?.id,state.coupleId)
    const [snapshot, setSnapshot] = useState<Snapshot>()
    const [panel, setPanel] = useState<Panel>()
    const [event, play] = useState<Moment|null>(null)
    const [error, hint] = useState('')
    const [saving, setSaving] = useState(false)
    const lock = useRef(false)
    const generation = useRef(0)
    const refresh = useCallback(async()=>{
        if(!url)return
        const order=++generation.current
        try {
            const next=await getSnapshot(url)
            if(order!==generation.current)return
            setSnapshot(current=>current && current.revision>next.revision ? current : next)
        } catch(e) {
            if(order!==generation.current)return
            if(e instanceof BookError && e.status===403) setSnapshot(undefined)
            hint(e instanceof BookError ? e.message : '다시 불러와 주세요.')
        }
    },[url])
    const invalidate=useCallback(()=>{ generation.current++ },[])
    useEffect(()=>{
        const resume=()=>{if(!document.hidden) void refresh()}
        resume()
        window.addEventListener('online',resume)
        document.addEventListener('visibilitychange',resume)
        return ()=>{
            invalidate()
            window.removeEventListener('online',resume)
            document.removeEventListener('visibilitychange',resume)
        }
    },[refresh,stale,invalidate])
    useEffect(()=>{
        if(!panel)return
        onPanel?.(true)
        return ()=>onPanel?.(false)
    },[onPanel,panel])
    async function save(data:object,file?:File) {
        if(!url || lock.current)return false
        lock.current=true
        hint('')
        setSaving(true)
        try {
            await updateBooks(url,data,file)
            notify?.()
            await refresh()
            return true
        } catch(e) {
            if(e instanceof BookError && (e.status===409||e.status===403))await refresh()
            hint(e instanceof BookError ? e.message : '저장하지 못했어요. 다시 시도해 주세요.')
            return false
        } finally {
            lock.current=false
            setSaving(false)
        }
    }
    function open(next:Panel) {
        if(lock.current)return
        hint('')
        setPanel(next)
        void refresh()
    }
    function close() { if(!lock.current){setPanel(undefined);hint('')} }
    const people=[state.self?.displayName||'나',state.partner?.displayName||'상대']
    const pic=snapshot?.album.find(p=>p.photo===snapshot.photo)??blank()
    return {url,snapshot,panel,save,refresh,open,close,hint,saving,error,pic,people,state,event,play}
}
