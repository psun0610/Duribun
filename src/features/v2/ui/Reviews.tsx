import { Button } from '@/components/ui/Button'
import { IconButton } from '@/components/ui/IconButton'
import { useState } from 'react'
import { ChevronDown, LockKeyhole, Heart, Pencil, Star } from 'lucide-react'
import type { Place, Review, Tag } from '../types'
import type { Session } from './types/ui.types'
import { scoreRows } from './utils/ratings'
import { Writer } from './Writer'
import s from './Reviews.module.scss'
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

const ReviewText = ({comment}:{comment:string}) => {
    const [expanded,setExpanded]=useState(false)
    const split = comment.search(/^\[예전 후기[^\]\n]*\]/m)
    const text = (split<0 ? comment : comment.slice(0,split)).trim()
    const excerpt = Array.from(text.split('\n').slice(0,3).join('\n')).slice(0,84).join('').trimEnd()
    return <>
        {text && <p>{text===excerpt || expanded ? text : excerpt+'…'}</p>}
        {text!==excerpt && <Button className={s.more} variant="ghost" aria-expanded={expanded}
            onClick={()=>setExpanded(!expanded)}>{expanded?'접기':'더 보기'}</Button>}
        {split>=0 && <details className={s.previous}>
            <summary>예전 후기 보기<ChevronDown size={14} aria-hidden/></summary>
            <p>{comment.slice(split)}</p>
        </details>}
    </>
}

export const Reviews = ({session,place,tags,waiting,write,setWrite}:Props) => {
    const {myReview:mine,partnerReview:other} = place
    const open = !!(place.myRated && place.partnerRated && mine && other)
    const partner = session.state.partner?.displayName || '상대'
    const me = session.state.self?.displayName || '나'
    const rows = mine ? scoreRows(mine,open?other:null) : []
    const common = new Set(open ? place.commonTags : [])
    const card = (name:string,review:Review,self:boolean) => {
        const selected=tags.filter(t=>review.tagIds.includes(t.id)&&!common.has(t.label))
        return <article className={s.review}>
            <header>
                <b>{name}</b>
                {!review.incomplete && <strong><Star size={14} aria-label="별점"/> {review.rating.toFixed(1)}</strong>}
                {review.recommendation && <small>{{yes:'추천',neutral:'보통',no:'비추천'}[review.recommendation]}</small>}
                {self&&<IconButton className={s.edit} aria-label="내 후기 수정" disabled={waiting}
                    onClick={()=>setWrite(true)}><Pencil size={16} aria-hidden/></IconButton>}
            </header>
            {review.incomplete&&<p>저장이 끝나지 않아 평균에서 제외했어요.</p>}
            {review.reason&&review.reason!==review.comment&&<small>{review.reason}</small>}
            {review.comment&&<ReviewText key={review.comment} comment={review.comment}/>}
            {selected.length>0&&<small>{selected.map(t=>'#'+t.label).join(' ')}</small>}
        </article>
    }
    const average = open && place.average!=null && <strong>둘의 평균 <Star size={16} aria-label="별점"/>{place.average.toFixed(1)}</strong>
    return <section className={s.reviews} key={place.id} aria-label="후기">
        {rows.length ? <details className={s.comparison}>
            <summary>{average}<span>{open?'항목별 별점 비교':'내 항목별 별점'}<ChevronDown size={16} aria-hidden/></span></summary>
            <table className={ratings.table}><thead><tr><th scope="col">항목</th><th scope="col">나</th>{open&&<th scope="col">{partner}</th>}</tr></thead>
                <tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>
                    <td>{hearts(r.mine)}</td>{open&&<td>{hearts(r.other)}</td>}</tr>)}</tbody>
            </table>
            {mine?.previousRating!=null&&<small>내 이전 총점 {mine.previousRating.toFixed(1)}</small>}
            {open&&other?.previousRating!=null&&<small>{partner} 이전 총점 {other.previousRating.toFixed(1)}</small>}
        </details> : average}
        {mine && card(me,mine,true)}
        {open && other && card(partner,other,false)}
        {!!common.size && <small>공통 태그&ensp;{Array.from(common,tag=>'#'+tag).join(' ')}</small>}
        {!place.myRated && <Button variant="primary" disabled={waiting} onClick={()=>setWrite(true)}><Star size={17} aria-hidden/>별점 남기기</Button>}
        {!open && <div className={s.wait}>
            <LockKeyhole size={14} aria-hidden/>{place.myRated ? partner+'의 후기 대기 중' :
                place.partnerRated ? '내 별점을 저장하면 '+partner+'의 후기가 열려요.' : '둘 다 후기를 남기면 함께 볼 수 있어요.'}
        </div>}
        {write && <Writer place={place} tags={tags} session={session} close={()=>setWrite(false)} pending={waiting}/>}
    </section>
}
