import { Skeleton as Bone } from '@/components/ui/Skeleton'
import s from './Social.module.scss'

// Match the feed structure while the next page's photos and text are unknown.
export function DiscoverCardsLoading({mine=false}:{mine?:boolean}) {
    return <>{[0,1].map(i=>
        <article className={s.card} key={i} aria-busy="true" aria-label="추천 불러오는 중">
            <div className={s.row}>
                <span className={s.identity}><Bone className={s.avatarSlot}/><Bone className={s.authorSlot}/></span>
                {!mine && <Bone className={s.follow}/>}
                <span className={s.menuSlot}><Bone/></span>
            </div>
            <div className={s.media} data-photo="">
                <Bone className={s.mediaSlot}/>
                {!mine && <span className={s.save}><Bone/></span>}
            </div>
            <div className={s.description}>
                <span className={s.row}><Bone/><Bone/></span>
                <span className={s.region}><Bone/></span>
                <span><Bone/></span>
                <span className={s.tags}><Bone/></span>
            </div>
        </article>
    )}</>
}
