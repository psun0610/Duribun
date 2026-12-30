import { Skeleton } from '@/components/ui/Skeleton'
import { useHouse } from './hooks/house'
import layout from '../Journal.module.scss'
import styles from './PairBooks.module.scss'

export function PageLoading() {
    return <div className="picturePage" role="status">
        <span className={layout.sr}>그림일기를 읽고 있어요</span>
        <div className="pageDate">
            <Skeleton className={styles.date}/>
            <div className="skyChoice"><Skeleton className={styles.weather}/></div>
        </div>
        <Skeleton className={styles.drawing}/>
        <div className={styles.writing}>
            <Skeleton/><Skeleton/><Skeleton/><Skeleton/>
        </div>
    </div>
}

export function BookLoading() {
    const {snapshot}=useHouse()
    const spread=snapshot?.pages.some(page=>page.owner===0)
    return <div className="journalShell">
        <div className="bookTabs" aria-hidden>
            <Skeleton className={styles.tab}/><Skeleton className={styles.tab}/>
        </div>
        <div className="journalView" data-cover={!spread}>
            {spread && <div className="facingPage" aria-hidden><PageLoading/></div>}
            <div className="diaryBook"><PageLoading/></div>
        </div>
    </div>
}
