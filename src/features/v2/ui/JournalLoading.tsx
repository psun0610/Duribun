import { BrandMark } from '@/components/BrandMark'
import type { Entry } from './types/ui.types'
import { PageLoading, pageShape } from './PageLoading'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export function JournalLoading({route}: {route:Entry}) {
    if (route.wardrobe || route.room) return <Skeleton variant={route.wardrobe?'wardrobe':'room'}/>
    const variant=route.journalPath ? pageShape(route.journalPath) :
        route.add?'register':route.id?(route.write?'writer':'detail'):undefined
    if (variant) return <PageLoading variant={variant}/>
    const tab=route.tab ?? 'home'
    return <main className={styles.app} data-journal-home={tab==='home'?true:undefined} aria-busy="true">
        <header className={styles.title}><span className={styles.brand}><BrandMark/>두리번</span></header>
        {tab==='home' ? <div className={styles.panels}>
            <Skeleton variant="cover"/>
            <section className={styles.records}><h1>우리의 발자국</h1><Skeleton variant="album"/></section>
        </div> : tab==='wish' ? <PickLoading/> : tab==='discover' ? <>
            <h2>발견</h2><Skeleton variant="deck"/>
        </> : <Skeleton variant={tab==='map'?'atlas':'account'}/>}
    </main>
}

export function PickLoading() {
    return <div className={styles.pickPage} aria-busy="true">
        <div className={styles.picker}><h1>데이트 픽</h1></div>
        <section className={styles.choices}><h2>후보</h2><Skeleton variant="pickRows"/></section>
    </div>
}
