'use client'

import { Button } from '@/components/ui/Button'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Editor } from './House'
import { Journal } from './Journal'
import { HouseContext, useHouse } from './hooks/house'
import { useBooks } from './hooks/useBooks'
import { fresh } from './utils/bookData'
import type { PairBooksProps } from './types/books.types'
import styles from './PairBooks.module.scss'
import './bookScenes.scss'

export { Details } from './House'
export { Events } from './Events'
export { SkyLetter } from './SkyLetter'
export { useHouse, useHouse as useMoment } from './hooks/house'

function Panels() {
    const { panel, close, snapshot, error, refresh, hint, saving }=useHouse()
    const dialog=useRef<HTMLDialogElement>(null)
    const pressed=useRef(false)
    const [draft,setDraft]=useState(()=>({draft:fresh(),id:''}))
    useEffect(()=>{
        const el=dialog.current
        if (!el || !panel) return
        const old=document.body.style.overflow
        el.showModal()
        document.body.style.overflow='hidden'
        return ()=>{ document.body.style.overflow=old; el.close() }
    },[panel])
    if (!panel) return error ? <Button variant="neutral" role="alert" className={styles.retry}
        onClick={()=>{hint('');void refresh()}}>{error}</Button> : null
    const book=panel.kind==='book'
    const title=book?'일기장':'우리 사진'
    return <dialog ref={dialog} className={book?'openBook':styles.photos} aria-label={title}
        onPointerDown={e=>{pressed.current=e.target===dialog.current}}
        onClick={e=>{if(pressed.current && e.target===dialog.current)close()}}
        onCancel={e=>{e.preventDefault();close()}}>
        <div className={book?'deskTop':'inside'} aria-busy={saving}>
            {!book&&<h2>우리 사진</h2>}
            {snapshot ? book ? <Journal pending={draft} setDraft={setDraft}/> : <Editor/> :
                !error&&<p className={styles.loading} role="status">불러오는 중</p>}
            <Button variant="neutral" className={book?'bookMark':styles.close} aria-label="닫기" disabled={saving}
                onClick={close}><X size={book?17:21}/></Button>
            {error&&<Button variant="neutral" role="alert" className={styles.retry} onClick={()=>{hint('');void refresh()}}>{error}</Button>}
        </div>
    </dialog>
}

function ActiveRoom(props:PairBooksProps) {
    const house=useBooks(props)
    return <HouseContext.Provider value={house}>
        <div className={styles.root+' duriPairBooks'}>
            {props.children}
            <Panels/>
        </div>
    </HouseContext.Provider>
}

export function PairBooks(props:PairBooksProps) {
    const {self,coupleId}=props.session.state
    return <ActiveRoom {...props} key={String(self?.id)+':'+coupleId}/>
}
