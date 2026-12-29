import { Button } from '@/components/ui/Button'
import { ChevronRight, LockKeyhole, Send, Heart, Pencil, SlidersHorizontal, Star } from 'lucide-react'
import type { Place, Review, Tag } from '../types'
import type { Session } from './types/ui.types'
import { scoreRows } from './utils/ratings'
import { useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Art } from './Art'
import { SkeletonImage } from './SkeletonImage'
import { photoUrl } from '../types'
import { formatDay } from './utils/journal.utils'
import { categories } from './const/journal.const'
import { Sharing } from './social/Discover'
import v from './Visits.module.scss'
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
    const [comparing,setComparing]=useState(false)
    const [sharing,setSharing]=useState(false)
    const card = (name:string,review:Review,self:boolean) => {
        const selected=tags.filter(t=>review.tagIds.includes(t.id))
        return <article className={v.review}>
            <div>
                <b>{name}</b>
                {!review.incomplete && <strong><Star size={14} fill="var(--primary)" color="var(--primary)" aria-label="별점"/> {review.rating.toFixed(1)}</strong>}
                {review.recommendation && <small>{{yes:'추천',neutral:'보통',no:'비추천'}[review.recommendation]}</small>}
                {self&&<Button variant="ghost" aria-label="내 후기 수정" disabled={waiting}
                    onClick={()=>setWrite(true)}><Pencil size={14} aria-hidden/>후기 수정</Button>}
            </div>
            {review.incomplete&&<p>저장이 끝나지 않아 평균에서 제외했어요.</p>}
            {review.reason&&<small>{review.reason}</small>}
            {review.comment&&<p>{review.comment}</p>}
            {selected.length>0&&<small>{selected.map(t=>'#'+t.label).join(' ')}</small>}
            {review.edited&&<small>수정됨</small>}
            {review.previousRating!=null&&<small>이전 총점 {review.previousRating.toFixed(1)}</small>}
        </article>
    }
    const comparison = !!rows.length && <details className={s.compare}>
        <summary><SlidersHorizontal size={17}/> {open?'항목별 별점 비교':'내 항목별 별점'}</summary>
        <table className={ratings.table}><thead><tr><th scope="col">항목</th><th scope="col">나</th>{open&&<th scope="col">{partner}</th>}</tr></thead>
            <tbody>{rows.map(r=><tr key={r.label}><th scope="row">{r.label}</th>
                <td>{hearts(r.mine)}</td>{open&&<td>{hearts(r.other)}</td>}</tr>)}</tbody>
        </table>
    </details>
    const both=mine?.recommendation && mine.recommendation===other?.recommendation ? mine.recommendation : null
    const commentary=<>
        {mine && card(me,mine,true)}
        {open && other && card(partner,other,false)}
        {open && !!place.commonTags?.length && <small>공통 태그&ensp;{place.commonTags.map(tag=>'#'+tag).join(' ')}</small>}
    </>
    return <section className={v.reviews}>
        {open && <Button variant="ghost" className={v.score} onClick={()=>setComparing(true)}>
            우리 둘의 별점<Star size={16} aria-hidden/>{place.average?.toFixed(1)}<ChevronRight size={16} aria-hidden/>
        </Button>}
        {commentary}
        {!place.myRated && <Button variant="primary" disabled={waiting} onClick={()=>setWrite(true)}><Star size={17} aria-hidden/>별점 남기기</Button>}
        {!open && <div className={v.wait}>
            <LockKeyhole size={14} aria-hidden/>{place.myRated ? partner+'의 후기 대기 중' :
                place.partnerRated ? '내 별점을 저장하면 '+partner+'의 후기가 열려요.' : '둘 다 후기를 남기면 함께 볼 수 있어요.'}
        </div>}
        {!open && comparison}
        {comparing && open && <BottomSheet title="우리 둘의 별점" back close={()=>setComparing(false)}>
            <div className={s.identity}>
                {place.thumbnail ? <SkeletonImage width={46} height={46} src={(session.api.photo ?? photoUrl)(place.thumbnail,true)} unoptimized alt=""/>:<Art category={place.category}/>}
                <div><strong>{place.name}</strong><small>{categories[place.category]} {formatDay(place.date)} {place.visitTime}</small></div>
            </div>
            <div className={v.average}>
                <small>둘이 준 별점의 평균</small>
                <strong><Star size={23} aria-hidden/>{place.average?.toFixed(1)}</strong>
                {both && both!=='neutral' && <span>{both==='yes'?'둘 다 추천해요.':'둘 다 아쉬웠어요.'}</span>}
            </div>
            {commentary}
            {comparison}
            <Button variant="ghost" onClick={()=>setSharing(true)}><Send size={16} aria-hidden/>추천 카드 미리보기<ChevronRight size={16} aria-hidden/></Button>
            <Button variant="primary" onClick={()=>setComparing(false)}>장소 상세로 돌아가기</Button>
            {sharing && <Sharing session={session} close={()=>setSharing(false)} placeId={place.id}/>}
        </BottomSheet>}
        {write && <Writer place={place} tags={tags} session={session} close={()=>setWrite(false)} pending={waiting}/>}
    </section>
}
