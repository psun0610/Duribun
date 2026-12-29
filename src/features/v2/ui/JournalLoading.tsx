import type { Entry } from './types/ui.types'
import { PageLoading, pageShape } from './PageLoading'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export function JournalLoading({route}: {route:Entry}) {
    if (route.wardrobe || route.room) return <Skeleton variant={route.wardrobe?'wardrobe':'room'}/>
    const variant=route.journalPath ? pageShape(route.journalPath) :
        route.add?'register':route.id?(route.write?'writer':'detail'):undefined
    if (variant) return <PageLoading variant={variant}/>
    if (!route.tab || route.tab==='home') return <Skeleton variant="home"/>
    return <main className={styles.app}>
        <div className={styles.title}><Skeleton variant="action"/></div>
        <Skeleton variant={route.tab==='map'?'atlas':route.tab==='wish'?'datePick':'account'}/>
    </main>
}
