import { Clock3, Pencil, SlidersHorizontal, Star } from 'lucide-react'
import { photoUrl, type Place, type Review, type Tag } from '../types'
import type { Session } from './types/ui.types'
import { scoreRows } from './utils/ratings'
import { SkeletonImage } from './SkeletonImage'
import { Writer } from './Writer'
import loadingStyle from './Skeleton.module.scss'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'

interface Props {
    session:Session; place:Place; tags:Tag[]; waiting:boolean; write:boolean
    setWrite:(value:boolean)=>void; view:(index:number)=>void
}

export const Reviews = ({session,place,tags,waiting,write,setWrite,view}:Props) => {
    const {myReview:mine,partnerReview:other} = place
    const open = !!(place.myRated && place.partnerRated && mine && other)
    const partner = session.state.partner?.displayName || '상대'
    const me = session.state.self?.displayName || '나'
    const rows = mine ? scoreRows(mine,open?other:null) : []
    const card = (name:string,review:Review,self:boolean) => {
        const photos=place.photos??[]
        const index=photos.findIndex(p=>p.mine===self)
        const selected=tags.filter(t=>review.tagIds.includes(t.id))
        return <article className={s.review}>
            <div>
                <div className={s.byline}>
                    <span aria-hidden>{Array.from(name)[0]}</span>
                    <b>{name}{self&&name!=='나'&&<small>&ensp;나</small>}</b>
                    {!review.incomplete && <strong><Star size={16} fill="var(--primary)" color="var(--primary)" aria-label="별점"/> {review.rating.toFixed(1)}</strong>}
                    {self&&<button aria-label="내 후기 수정" disabled={waiting} onClick={()=>setWrite(true)}><Pencil size={14}/> 수정</button>}
                </div>
                {review.incomplete&&<p>저장이 끝나지 않아 평균에서 제외했어요.</p>}
                {review.comment&&<p>{review.comment}</p>}
                <small>{selected.map(t=>'#'+t.label).join(' ')}{review.edited?'\u2002수정됨':''}</small>
                {review.previousRating!=null&&<small>이전 총점 {review.previousRating.toFixed(1)}</small>}
            </div>
            {index>=0&&<button className={loadingStyle.preview} onClick={()=>view(index)}><SkeletonImage alt={name+'의 사진'} width={78} height={78}
                src={(session.api.photo??photoUrl)(photos[index].path,true)} unoptimized/></button>}
        </article>
    }
    return <section className={s.reviews}>
        {mine && card(me,mine,true)}
        {open && other && card(partner,other,false)}
        {!open && <div className={s.wait}>
            <Clock3 size={18}/>{place.myRated ? partner+'의 후기 대기 중' : place.partnerRated ? '내 후기를 남길 차례예요' : '둘 다 후기를 남기면 서로의 사진과 후기가 열려요.'}
        </div>}
        {!place.myRated && <button className={styles.primary} disabled={session.busy} onClick={()=>setWrite(true)}>후기 남기기</button>}
        {!!rows.length && <details className={s.compare}>
            <summary><SlidersHorizontal size={17}/> {open?'항목별 별점 비교':'내 항목별 별점'}</summary>
            <table><thead><tr><th scope="col">항목</th><th scope="col">나</th>{open&&<th scope="col">{partner}</th>}</tr></thead>
                <tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>
                    <td>{r.mine?.toFixed(1)??'–'}</td>{open&&<td>{r.other?.toFixed(1)??'–'}</td>}</tr>)}</tbody>
            </table>
        </details>}
        {open && !!place.commonTags?.length && <small>공통 태그&ensp;{place.commonTags.map(tag=>'#'+tag).join(' ')}</small>}
        {write && <Writer place={place} tags={tags} session={session} close={()=>setWrite(false)} pending={waiting}/>}
    </section>
}
