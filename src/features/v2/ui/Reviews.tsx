import { Button } from '@/components/ui/Button'
import { Clock3, Heart, Pencil, SlidersHorizontal, Star } from 'lucide-react'
import type { Place, Review, Tag } from '../types'
import type { Session } from './types/ui.types'
import { scoreRows } from './utils/ratings'
import { Writer } from './Writer'
import s from './Memory.module.scss'
import ratings from './ReviewHearts.module.scss'

interface Props {
    session:Session; place:Place; tags:Tag[]; waiting:boolean; write:boolean
    setWrite:(value:boolean)=>void
}

const hearts = (score?:number) => score==null ? '–' : (
    <span className={ratings.score}>
        <span className={ratings.hearts} role="img" aria-label={`5점 만점에 ${score}점`}>
            {[1,2,3,4,5].map(point=>
                <span key={point} aria-hidden="true">
                    <Heart fill={score>=point?'currentColor':'none'}/>
                    {score===point-.5 && <Heart className={ratings.half} fill="currentColor"/>}
                </span>)}
        </span>
        <b aria-hidden="true">{score.toFixed(1)}</b>
    </span>
)

export const Reviews = ({session,place,tags,waiting,write,setWrite}:Props) => {
    const {myReview:mine,partnerReview:other} = place
    const open = !!(place.myRated && place.partnerRated && mine && other)
    const partner = session.state.partner?.displayName || '상대'
    const me = session.state.self?.displayName || '나'
    const rows = mine ? scoreRows(mine,open?other:null) : []
    const card = (name:string,review:Review,self:boolean) => {
        const selected=tags.filter(t=>review.tagIds.includes(t.id))
        return <article className={s.review}>
            <div className={s.byline}>
                <span aria-hidden>{Array.from(name)[0]}</span>
                <b>{name}{self&&name!=='나'&&<small>&ensp;나</small>}</b>
                {!review.incomplete && <strong><Star size={16} fill="var(--primary)" color="var(--primary)" aria-label="별점"/> {review.rating.toFixed(1)}</strong>}
                {self&&<Button variant="neutral" aria-label="내 후기 수정" disabled={waiting} onClick={()=>setWrite(true)}><Pencil size={14}/> 수정</Button>}
            </div>
            {review.incomplete&&<p>저장이 끝나지 않아 평균에서 제외했어요.</p>}
            {review.comment&&<p>{review.comment}</p>}
            <small>{selected.map(t=>'#'+t.label).join(' ')}{review.edited?'\u2002수정됨':''}</small>
            {review.previousRating!=null&&<small>이전 총점 {review.previousRating.toFixed(1)}</small>}
        </article>
    }

    return <section className={s.reviews}>
        {mine && card(me,mine,true)}
        {open && other && card(partner,other,false)}
        {!open && <div className={s.wait}>
            <Clock3 size={18}/>{place.myRated ? partner+'의 후기 대기 중' : place.partnerRated ? '내 후기를 남길 차례예요' : '둘 다 후기를 남기면 함께 볼 수 있어요.'}
        </div>}
        {!place.myRated && <Button variant="primary" disabled={session.busy} onClick={()=>setWrite(true)}>후기 남기기</Button>}
        {!!rows.length && <details className={s.compare}>
            <summary><SlidersHorizontal size={17}/> {open?'항목별 별점 비교':'내 항목별 별점'}</summary>
            <table className={ratings.table}><thead><tr><th scope="col">항목</th><th scope="col">나</th>{open&&<th scope="col">{partner}</th>}</tr></thead>
                <tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>
                    <td>{hearts(r.mine)}</td>{open&&<td>{hearts(r.other)}</td>}</tr>)}</tbody>
            </table>
        </details>}
        {open && !!place.commonTags?.length && <small>공통 태그&ensp;{place.commonTags.map(tag=>'#'+tag).join(' ')}</small>}
        {write && <Writer place={place} tags={tags} session={session} close={()=>setWrite(false)} pending={waiting}/>}
    </section>
}
