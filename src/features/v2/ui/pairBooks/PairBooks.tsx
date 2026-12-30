'use client'

import { BottomSheet } from '@/components/ui/BottomSheet'
import { Button } from '@/components/ui/Button'
import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { Editor } from './House'
import dynamic from 'next/dynamic'
import { BookLoading } from './BookLoading'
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

const Journal = dynamic(()=>import('./Journal').then(module=>module.Journal), {
    loading: BookLoading,
})

function Panels() {
    const { panel, close, snapshot, error, refresh, hint, saving }=useHouse()
    const dialog=useRef<HTMLDialogElement>(null)
    const pressed=useRef(false)
    const [draft,setDraft]=useState(()=>({draft:fresh(),id:''}))
    useEffect(()=>{
        const el=dialog.current
        if (!el || panel?.kind !== 'book') return
        const old=document.body.style.overflow
        el.showModal()
        document.body.style.overflow='hidden'
        return ()=>{ document.body.style.overflow=old; el.close() }
    },[panel])
    if (!panel) return error ? <Button variant="neutral" role="alert" className={styles.retry}
        onClick={()=>{hint('');void refresh()}}>{error}</Button> : null
    const retry=error&&<Button variant="neutral" role="alert" className={styles.retry} onClick={()=>{hint('');void refresh()}}>{error}</Button>
    const photoLoading=!error&&<p className={styles.loading} role="status">불러오는 중</p>
    if (panel.kind!=='book') return <BottomSheet title="우리 사진" busy={saving} close={close}>
        <div className={'inside '+styles.photos} aria-busy={saving}>
            {snapshot ? <Editor/> : photoLoading}
            {retry}
        </div>
    </BottomSheet>
    return <dialog ref={dialog} className="openBook" aria-busy={saving} aria-label="일기장"
        onPointerDown={e=>{pressed.current=e.target===dialog.current}}
        onClick={e=>{if(pressed.current && e.target===dialog.current)close()}}
        onCancel={e=>{e.preventDefault();close()}}>
        <div className="deskTop">
            {snapshot ? <Journal pending={draft} setDraft={setDraft}/> : error ?
                <div className="journalShell">
                    <div className="journalView" data-cover="true">
                        <div className="diaryBook"><div className="waitingPaper" role="alert">
                            {error}
                            <Button variant="neutral" onClick={()=>{hint('');void refresh()}}>다시 불러오기</Button>
                        </div></div>
                    </div>
                </div> : <BookLoading/>}
            <Button variant="neutral" className="bookMark" aria-label="닫기" disabled={saving}
                onClick={close}><X size={17}/></Button>
            {snapshot && retry}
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
