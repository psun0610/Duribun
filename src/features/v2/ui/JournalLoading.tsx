'use client'
import { Skeleton as Bone } from '@/components/ui/Skeleton'

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Dices, Plus } from 'lucide-react'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { interests } from './const/journal.const'
import { ListHeading } from './ListHeading'
import { ListFilterButton } from './FootprintSort'
import { DiscoverCardsLoading } from './social/DiscoverCardsLoading'
import { DiscoverHeader } from './social/DiscoverHeader'
import { CoupleLinks, SettingsLinks } from './JournalMenus'
import { Button, MenuList } from '@/components/ui'
import { FootprintsLoading } from './days/FootprintHeader'
import summary from './reports/Summary.module.scss'
import maps from './MapView.module.scss'
import { HomeSummary } from './reports/HomeSummary'
import { BrandMark } from '@/components/BrandMark'
import type { Entry } from './types/ui.types'
import { PageLoading, pageShape } from './PageLoading'
import { Skeleton } from './Skeleton'
import social from './social/Social.module.scss'
import styles from './Journal.module.scss'
import account from './Account.module.scss'

const watchHistory=(notify:()=>void)=>{
    window.addEventListener('popstate',notify)
    return ()=>window.removeEventListener('popstate',notify)
}

export function JournalLoading({route}: {route:Entry}) {
    const restored=useSyncExternalStore(watchHistory,()=>history.state?.journalTab ?? 'home',()=>null)
    if (route.wardrobe || route.room) return <PageLoading variant={route.wardrobe?'wardrobe':'room'}/>
    const variant=route.journalPath ? pageShape(route.journalPath) :
        route.add?'register':route.id?(route.write?'writer':'detail'):undefined
    const path=route.journalPath ?? (route.add?'add':route.id?'place/'+route.id+(route.write?'/write':''):undefined)
    if (variant) return <PageLoading variant={variant} path={path}/>
    const tab=(restored==='me' || restored==='map') && (!route.tab || route.tab==='home') ? restored : route.tab ?? 'home'
    return <main className={styles.app} data-tab={tab} data-journal-workspace="" aria-busy="true">
        <header className={styles.title}><span className={styles.brand}><BrandMark/>두리번</span></header>
        {tab==='home' && restored===null && <>
            <div className={account.restore}><AccountLoading/></div>
            <div className={account.restoreMap}><AtlasLoading/></div>
        </>}
        {tab==='home' ? <div className={styles.panels}>
            <div className={styles.side}>
                <div className={summary.pair} aria-hidden>
                    <div className={summary.names}>
                        <strong><span className={styles.pairPlaceholder}><Bone/></span></strong>
                        <span className={styles.pairPlaceholder}><Bone/></span>
                    </div>
                    <Bone className={summary.roomPlaceholder}/>
                </div>
                <HomeSummary loading rows={[]} open={()=>{}}/>
            </div>
            <div className={styles.feed}><FootprintsLoading/></div>
        </div> : tab==='wish' ? <PickLoading/> : tab==='discover' ? <DiscoverLoading/> :
            tab==='map'?<AtlasLoading/>:<AccountLoading/>}
    </main>
}

export function DiscoverLoading(){
    return <section className={social.panel} aria-busy="true">
        <DiscoverHeader/>
        <DiscoverCardsLoading/>
    </section>
}

function AtlasLoading(){
    return <section className={maps.atlas} aria-busy="true">
        <div><div className={maps.frame}><Skeleton variant="map"/></div></div>
        <div className={maps.places}><FootprintsLoading atlas/></div>
    </section>
}

function PendingMenuRow(){
    return <div className={account.pendingRow} aria-hidden><Bone/><Bone/><Bone/></div>
}

export function AccountLoading(){
    return <section className={styles.profile} aria-busy="true">
        <header className={account.heading} aria-hidden>
            <div className={account.profileLoading}><span className={account.faces}><Bone/><Bone/></span><Bone/></div>
        </header>
        <div className={account.care} aria-hidden><span className={account.companion}><Bone/><Bone/></span><Bone/></div>
        <MenuList as="section">
            <h2>내 기록</h2>
            <PendingMenuRow/>
            <CoupleLinks/>
            <PendingMenuRow/>
        </MenuList>
        <MenuList as="section">
            <SettingsLinks/>
            <PendingMenuRow/><PendingMenuRow/>
        </MenuList>
        <MenuList as="section"><h2>도움말</h2><PendingMenuRow/><PendingMenuRow/></MenuList>
        <MenuList as="article"><h2>계정</h2><PendingMenuRow/><PendingMenuRow/></MenuList>
    </section>
}

interface ChipProps {
    partner?:string
    segment?:typeof interests[number]
    change?:(value:typeof interests[number])=>void
}

export function PickChips({partner,segment='all',change}:ChipProps){
    const marker=useRef<HTMLSpanElement>(null)
    useLayoutEffect(()=>{
        const active=marker.current?.closest('button')
        const row=active?.parentElement
        if (!row || !active) return
        const reveal=()=>{
            const box=row.getBoundingClientRect(),button=active.getBoundingClientRect()
            if(button.left<box.left) row.scrollLeft+=button.left-box.left
            else if(button.right>box.right) row.scrollLeft+=button.right-box.right
        }
        reveal()
        const observer=new ResizeObserver(reveal)
        observer.observe(row)
        observer.observe(active)
        return ()=>observer.disconnect()
    },[segment,partner])
    const labels={all:'전체',mine:'내 PICK',both:'커플 PICK'}
    return <SegmentedControl variant="neutral" className={styles.pickTabs} ariaLabel="픽한 사람"
        disabled={!change} value={segment} onChange={value=>change?.(value)}
        options={interests.map(value=>({value,label:<span ref={value===segment ? marker : undefined}>{value==='partner'?
            <><b>{partner ?? <Skeleton variant="action" label="이름 불러오는 중"/>}</b><span> PICK</span></>:<span>{labels[value]}</span>}</span>}))}/>
}

type PickHeaderProps = {
    count?:number
    loading:boolean
    filters?:boolean
    filtered?:boolean
    showFilters?:()=>void
    add?:()=>void
}

export function PickHeader({count,loading,filters=false,filtered=false,showFilters,add}:PickHeaderProps) {
    return <ListHeading title="후보" total={count} pending={loading}>
        <ListFilterButton label="필터" open={filters} active={filtered} pressed={filtered} onOpen={showFilters}/>
        <Button size="icon" variant="custom" className={styles.pickAdd} aria-label="후보 추가" disabled={!add} onClick={add}>
            <Plus size={20}/>
        </Button>
    </ListHeading>
}

export function PickLoading() {
    return <div className={styles.pickPage} aria-busy="true">
        <div className={styles.picker}>
            <div className={styles.bar}>
                <h1>데이트 픽</h1>
                <Button size="text" variant="neutral" className={styles.dice} disabled><Dices size={18}/>데이트 뽑기</Button>
            </div>
            <PickChips/>
        </div>
        <section className={styles.choices}>
            <PickHeader loading/>
            <Skeleton variant="pickRows" label="후보 불러오는 중"/>
        </section>
    </div>
}
