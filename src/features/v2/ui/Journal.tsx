'use client'

import { useState } from 'react'
import { Home, RotateCw, Bookmark, Plus, UserRound } from 'lucide-react'

import type { Api, Entry, Session, Sheet, Tab, Target } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { useJournal } from './hooks/useJournal'
import { Modal } from './Modal'
import { Access } from './Access'
import { Account } from './Account'
import { Collection } from './Collection'
import { Register } from './Register'
import { Detail } from './Detail'
import styles from './Journal.module.scss'

interface Props { api: Api; initialRoute?: Entry }

export const Journal = ({api, initialRoute = {}}: Props) => {
    const journal = useJournal(api)
    const {state, refresh} = journal
    return <main className={styles.app}>
        {!state ? <p role="status">{copy.loading}</p>
            : !state.ok ? <section className={styles.empty}>
                <p role="alert">{message(state)}</p>
                <button onClick={refresh}>다시 불러오기</button>
            </section>
            : state.status !== 'active' ? <Access session={{...journal, state}}/>
            : journal.restored ? <section className={styles.quiet}>
                <h1>연결 끊기를 취소했어요</h1>
                <p>두 사람의 가볼 곳과 관심, 방문, 사진, 평가를 다시 볼 수 있어요.</p>
                <button className={styles.dark} onClick={journal.acknowledge}>기존 기록 보기</button>
            </section>
            : <Workspace key={state.coupleId + ':' + state.self?.id}
                session={{...journal, state}} route={initialRoute}/>}
    </main>
}

const Workspace = ({session, route}: { session: Session; route: Entry }) => {
    const [tab, setTab] = useState<Tab>(route.tab ?? 'home')
    const [sheet, setSheet] = useState<Sheet | undefined>(route.add ? 'add' : undefined)
    const [target, setTarget] = useState<Target | undefined>(route.id ? {id: route.id, write: route.write} : undefined)
    const [notice, setNotice] = useState('')
    const [reset, setReset] = useState(0)
    const close = () => setSheet(undefined)
    const show = (next: Tab, text = '') => {
        setTarget(undefined)
        close()
        setTab(next)
        setNotice(text)
        setReset(v => v + 1)
        window.scrollTo(0, 0)
    }
    const {busy, refresh} = session
    const addChoices = tab === 'wish' ? ['candidate', 'visited'] as const : ['visited', 'candidate'] as const
    const nav = (key: Tab, Icon: typeof Home) => <button aria-current={tab === key ? 'page' : undefined}
        onClick={() => show(key)}><Icon size={22}/>{key === 'home' ? '홈' : copy[key]}</button>

    return <>
        <header className={styles.title}>
            <h1>{copy[tab]}</h1>
            <button onClick={refresh} aria-label="새로고침"><RotateCw size={19}/></button>
        </header>
        {notice && <p role="status" className={styles.notice}>{notice}</p>}
        {tab === 'me' ? <Account session={session} sheet={sheet} open={setSheet}/>
            : <Collection key={reset} session={session} wish={tab === 'wish'}
                open={setSheet} show={show} detail={setTarget}/>}
        <nav aria-label="주 메뉴" className={styles.nav}>
            <div>
                {nav('home', Home)}
                {nav('wish', Bookmark)}
                {nav('me', UserRound)}
            </div>
            <button className={styles.add} onClick={() => setSheet('add')} aria-label={copy.add}>
                <Plus size={27}/>
            </button>
        </nav>
        {sheet === 'add' && <Modal title="어디에 남길까요?" close={close}>
            {addChoices.map((purpose, index) => <button key={purpose}
                className={index === 0 ? styles.primary : undefined}
                onClick={() => setSheet(purpose)}>{copy[purpose]}</button>)}
            <button onClick={close}>취소</button>
        </Modal>}
        {(sheet === 'candidate' || sheet === 'visited') &&
            <Register session={session} initial={sheet} close={close}
                detail={setTarget} saved={record => {
                    if (record.kind === 'visited') {
                        show('home')
                        setTarget({id:record.id, done:true})
                    } else show('wish', '가볼 곳에 저장했어요.')
                }}/>}
        {sheet === 'legacy' && <Modal title={copy.legacy} close={close} busy={busy}>
            <Collection session={session} legacy wish={false} open={setSheet} show={show} detail={setTarget}/>
        </Modal>}
        {target && <Detail key={target.id + (target.done ? ':saved' : ':detail')} target={target} session={session}
            close={() => setTarget(undefined)} show={show} saved={id => {
                show('home')
                setTarget({id, done:true})
            }}/>}
    </>
}
