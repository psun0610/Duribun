'use client'

import { DiscoverHeader } from './social/DiscoverHeader'
import { CoupleLinks, SettingsLinks } from './JournalMenus'
import { Button, MenuList } from '@/components/ui'
import { HomeSummary } from './reports/HomeSummary'
import { BrandMark } from '@/components/BrandMark'
import type { Entry } from './types/ui.types'
import { PageLoading, pageShape } from './PageLoading'
import { Skeleton } from './Skeleton'
import social from './social/Social.module.scss'
import styles from './Journal.module.scss'

export function JournalLoading({route}: {route:Entry}) {
    if (route.wardrobe || route.room) return <PageLoading variant={route.wardrobe?'wardrobe':'room'}/>
    const variant=route.journalPath ? pageShape(route.journalPath) :
        route.add?'register':route.id?(route.write?'writer':'detail'):undefined
    const path=route.journalPath ?? (route.add?'add':route.id?'place/'+route.id+(route.write?'/write':''):undefined)
    if (variant) return <PageLoading variant={variant} path={path}/>
    const tab=route.tab ?? 'home'
    return <main className={styles.app} data-journal-home={tab==='home'?true:undefined} aria-busy="true">
        <header className={styles.title}><span className={styles.brand}><BrandMark/>두리번</span></header>
        {tab==='home' ? <div className={styles.panels}>
            <Skeleton variant="cover"/>
            <HomeSummary loading rows={[]} open={()=>{}}/>
            <section className={styles.records}><h1>우리의 발자국</h1><Skeleton variant="album"/></section>
        </div> : tab==='wish' ? <PickLoading/> : tab==='discover' ? <DiscoverLoading/> :
            tab==='map'?<AtlasLoading/>:<AccountLoading/>}
    </main>
}

export function DiscoverLoading(){
    return <section className={social.panel} aria-busy="true">
        <DiscoverHeader/>
        <Skeleton variant="deck"/>
    </section>
}

function AtlasLoading(){
    return <section className={styles.stack} aria-busy="true">
        <div className={styles.bar}><h2>둘의 지도</h2><Button variant="neutral" disabled>지역 선택</Button></div>
        <Skeleton variant="cover"/>
        <h2>전국 발자국</h2><Skeleton variant="list"/>
    </section>
}

export function AccountLoading(){
    return <section className={styles.stack} aria-busy="true">
        <Skeleton variant="results"/>
        <MenuList>
            <CoupleLinks/>
        </MenuList>
        <MenuList as="section">
            <SettingsLinks/>
        </MenuList>
    </section>
}

export function PickLoading() {
    return <div className={styles.pickPage} aria-busy="true">
        <div className={styles.picker}><h1>데이트 픽</h1></div>
        <section className={styles.choices}><h2>후보</h2><Skeleton variant="pickRows"/></section>
    </div>
}
