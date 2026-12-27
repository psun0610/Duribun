import type { Entry } from './types/ui.types'
import { Skeleton } from './Skeleton'
import styles from './Journal.module.scss'

export function JournalLoading({route}: {route:Entry}) {
    if (route.wardrobe || route.room) return <Skeleton variant={route.wardrobe?'wardrobe':'room'}/>
    if (route.add || route.id) return <main className={styles.app}>
        <Skeleton variant={route.add?'register':route.write?'writer':'detail'}/>
    </main>
    if (!route.tab || route.tab==='home') return <Skeleton variant="home"/>
    return <main className={styles.app}>
        <div className={styles.title}><Skeleton variant="action"/></div>
        <Skeleton variant={route.tab==='map'?'atlas':route.tab==='wish'?'datePick':'account'}/>
    </main>
}
