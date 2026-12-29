import type { Target } from './types/ui.types'
import type { SkeletonProps } from './types/skeleton.types'
import { Skeleton } from './Skeleton'
import styles from './PageLoading.module.scss'

export function pageShape(path:string):SkeletonProps['variant'] | undefined {
    const [screen,,panel]=path.split('/')
    switch(screen){
        case 'book': return 'notebook'
        case 'add': return 'register'
        case 'place': return panel==='write'?'writer':panel==='photos'?'photoSettings':'detail'
        case 'day': return panel==='edit'?'dayEdit':'day'
        case 'monthly': case 'taste': case 'push': case 'sharing': case 'friends': return screen
    }
}

export function placeLoading(target:Target) {
    if (target.done) return {variant:'receipt' as const, title:'방문 기록을 남겼어요'}
    const panel=target.startPanel ?? (target.write?'write':'')
    const path='place/'+target.id+(panel?'/'+panel:'')
    return {pagePath:'/app/journal/'+path, variant:pageShape(path) ?? 'detail',
        title:panel==='write'?'후기':panel==='photos'?'장소 사진':'장소 상세'}
}

// Initial navigation has no mounted dialog. Do not add a history entry for its placeholder.
export function PageLoading({variant}:SkeletonProps) {
    return <main className={styles.page} data-loading-page={variant} aria-busy="true">
        <div className={styles.header} aria-hidden="true"><i/><span/></div>
        <Skeleton variant={variant}/>
    </main>
}
