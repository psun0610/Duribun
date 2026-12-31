import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { PairMark } from './PairMark'
import { IconButton } from '@/components/ui/IconButton'
import { PendingReview } from './PendingReview'
import { ChevronDown, LockKeyhole, Pencil, Star } from 'lucide-react'
import type { Place, Review, Tag } from '../types'
import type { Session } from './types/ui.types'
import { scoreRows } from './utils/ratings'
import s from './Reviews.module.scss'
import ratings from './ReviewHearts.module.scss'

interface Props {
    session:Session; place:Place; tags:Tag[]; waiting:boolean
    setWrite:(value:boolean)=>void
}

const hearts = (score?:number) => score==null ? '–' : (
    <span className={ratings.score}>
        <span className={ratings.hearts} role="img" aria-label={`5점 만점에 ${score}점`}>
            {[1,2,3,4,5].map(point=>
                <span key={point} aria-hidden="true">
                    <Star fill={score>=point?'currentColor':'none'}/>
                    {score===point-.5 && <Star className={ratings.half} fill="currentColor"/>}
                </span>)}
        </span>
        <b aria-hidden="true">{score.toFixed(1)}</b>
    </span>
)

export const Reviews = ({session,place,tags,waiting,setWrite}:Props) => {
    const {myReview:mine,partnerReview:other} = place
    const open = !!(place.myRated && place.partnerRated && mine && other)
    const partner = session.state.partner?.displayName || '상대'
    const me = session.state.self?.displayName || '나'
    const colors=session.state.pair?.reviewStyle
    const first=session.state.growth?.seat!==1
    const color=(self:boolean)=>{
        const tint=self ? colors?.self : colors?.partner
        if (tint==='pink' || tint==='blue') return tint
        return self===first ? 'blue' : 'pink'
    }
    const rows = mine ? scoreRows(mine,open?other:null) : []
    const common = new Set(open ? place.commonTags : [])
    const author = (name:string,self:boolean) => <>
        <Avatar className={s.avatar} size={32} name={name}
            src={(self ? session.state.self : session.state.partner)?.avatarUrl}/>
        <b>{name}</b>
    </>
    const card = (name:string,review:Review,self:boolean) => {
        const selected=tags.filter(t=>review.tagIds.includes(t.id))
        return <article className={s.review} data-tint={color(self)}>
            <header>
                {author(name,self)}
                {!review.incomplete && <strong><Star size={14} aria-label="별점"/> {review.rating.toFixed(1)}</strong>}
                {review.recommendation && <small>{{yes:'추천',neutral:'보통',no:'비추천'}[review.recommendation]}</small>}
                {self&&<IconButton className={s.edit} aria-label="내 후기 수정" disabled={waiting}
                    onClick={()=>setWrite(true)}><Pencil size={16} aria-hidden/></IconButton>}
            </header>
            {review.incomplete&&<p>저장이 끝나지 않아 평균에서 제외했어요.</p>}
            {review.reason&&review.reason!==review.comment&&<small>{review.reason}</small>}
            {review.comment?.trim() && <p>{review.comment}</p>}
            {selected.length>0&&<small>{selected.map(t=>'#'+t.label).join(' ')}</small>}
        </article>
    }
    const empty = (name:string,self:boolean) => {
        const locked=!self && place.partnerRated
        return <article className={s.review} data-tint={color(self)}>
            <header>
                {author(name,self)}
                <strong aria-label={locked?'비공개 별점':'아직 별점 없음'}>
                    <Star size={14} aria-hidden/>
                    {locked ? <span className={s.hiddenScore} aria-hidden/> : '–'}
                </strong>
            </header>
            {self ? <Button variant="custom" className={s.write} disabled={waiting} onClick={()=>setWrite(true)}>
                <Pencil size={19} aria-hidden/>이 장소는 어땠나요?
            </Button> : locked ? <div className={s.locked} role="img" aria-label="내 후기를 남기면 상대의 별점과 후기가 열려요">
                <LockKeyhole size={22} aria-hidden/>
            </div> : <div className={s.wait}><PendingReview size={19}/>아직 후기를 남기지 않았어요.</div>}
        </article>
    }
    const sharedTags = common.size>0 && <small>공통 태그&ensp;{Array.from(common,tag=>'#'+tag).join(' ')}</small>
    const average = open && place.average!=null && <strong>
        둘의 평균
        <span className={s.pairStars} aria-hidden data-score data-interest="both">
            <PairMark kind="star" state="both" partner/>
        </span>
        {place.average.toFixed(1)}
    </strong>
    return <section className={s.reviews} key={place.id} aria-label="후기">
        {(rows.length>0 || average || common.size>0) && <div className={s.overview}>
            {rows.length ? <details className={s.comparison}>
                <summary><span className={s.comparisonHeader}>{average}<span>{open?'항목별 별점 비교':'내 항목별 별점'}<ChevronDown size={16} aria-hidden/></span></span>{sharedTags}</summary>
                <table className={ratings.table}><thead><tr><th scope="col">항목</th><th scope="col">나</th>{open&&<th scope="col">{partner}</th>}</tr></thead>
                    <tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>
                        <td>{hearts(r.mine)}</td>{open&&<td>{hearts(r.other)}</td>}</tr>)}</tbody>
                </table>
                {mine?.previousRating!=null&&<small>내 이전 총점 {mine.previousRating.toFixed(1)}</small>}
                {open&&other?.previousRating!=null&&<small>{partner} 이전 총점 {other.previousRating.toFixed(1)}</small>}
            </details> : <>{average}{sharedTags}</>}
        </div>}
        {mine ? card(me,mine,true) : empty(me,true)}
        {open && other && card(partner,other,false)}
        {!open && empty(partner,false)}
    </section>
}
