import { matchesReviewTag, reviewHashtag } from '@/lib/reviewTags'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { PairScore } from '../PairScore'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Button, Input, MoreButton, Select } from '@/components/ui'
import { useEffect, useRef, useState } from 'react'
import { Bookmark, ChevronRight, MapPin } from 'lucide-react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { REGION_NAMES } from '../const/map.const'
import { SkeletonImage } from '../SkeletonImage'
import { type Post, categories, verdict } from '../../social/model'
import { imageUrl } from './client'
import s from './Social.module.scss'

export type Filters={who:'all'|'friends'|'following';category:keyof typeof categories|'all';vote:'all'|'yes'|'no';sort:'new'|'old'|'score'}
export const initial:Filters={who:'all',category:'all',vote:'all',sort:'new'}
export function filtered(items:Post[],text:string,f:Filters) {
    const query=text.trim().toLocaleLowerCase()
    const results=items.filter(p=>(!query||[p.name,p.address,p.title,...p.tags].join(' ').toLowerCase().includes(query)||matchesReviewTag(p.tags,query)) &&
        (f.who==='all'||(f.who==='friends'?p.friend:p.following)) &&
        (f.category==='all'||p.category===f.category) &&
        (f.vote==='all'||(p.reviews.length===2&&p.reviews.every(r=>r.vote===f.vote))))
    if(f.sort==='old') results.reverse()
    if(f.sort==='score') results.sort((a,b)=>(b.average??0)-(a.average??0))
    return results
}
export function FilterPanel({items,text,current,close,apply,next,loading}:{
    next?:()=>void;loading:boolean
    items:Post[];text:string;current:Filters;close:()=>void;apply:(v:Filters)=>void
}) {
    const [value,set]=useState(current)
    return <BottomSheet title="필터" close={close}>
        {([['who','작성자',{all:'전체',friends:'친구',following:'팔로잉'}],
            ['category','장소 유형',{all:'전체',...categories}],
            ['vote','추천 여부',{all:'전체',yes:'둘 다 추천해요',no:'둘 다 아쉬웠어요'}],
            ['sort','정렬',{new:'최신순',old:'오래된 순',score:'별점 높은 순'}]] as const).map(([key,name,values])=>
            <div key={key} className={s.group}><b>{name}</b><SegmentedControl variant="custom" ariaLabel={name} className={s.filters}
                value={value[key]} onChange={id=>set({...value,[key]:id})}
                options={Object.entries(values).map(([value,label])=>({value,label}))}/></div>)}
        {next && <Button variant="neutral" isLoading={loading} onClick={next}>다음 추천도 확인하기</Button>}
        <BottomCTA layout="row" className={s.row}>
            <Button variant="neutral" onClick={()=>set(initial)}>초기화</Button>
            <Button variant="primary" onClick={()=>apply(value)}>후기 {filtered(items,text,value).length}개 보기</Button>
        </BottomCTA>
    </BottomSheet>
}

export function Photo({space,post,full=false}:{space:string;post:Post;full?:boolean}) {
    const id=post.photos[0]
    return id?<SkeletonImage src={imageUrl(space,post.id,id,full)} fill sizes="410px" alt={post.name} unoptimized/>:
        <span className={s.blank}><MapPin size={30}/></span>
}
type ItemProps={bookmarked?:boolean;post:Post;space:string;detail:()=>void;profile:()=>void;menu:()=>void;follow:()=>void;pick:()=>void}
export function FeedItem({post:p,bookmarked,space,detail,profile,menu,follow,pick}:ItemProps) {
    const heading=verdict(p)
    const photo=p.photos.length>0
    const saveLabel=bookmarked!==undefined?(bookmarked?'저장됨':'저장'):p.saved?'저장됨':'데이트 픽'
    const save=!p.mine && <Button size={photo?"text":"icon"} variant="custom" className={s.save} disabled={bookmarked===undefined && p.saved}
        aria-pressed={bookmarked} aria-label={saveLabel} onClick={pick}>
        <Bookmark aria-hidden size={photo?15:18} fill={(bookmarked??p.saved)?'currentColor':'none'}/>
        {photo && saveLabel}
    </Button>
    return <article className={s.card}>
        <div className={s.row}>
            <Button variant="custom" className={s.identity} onClick={profile}>
                <span aria-hidden><SkeletonImage loading="eager" src="/duri/hello.webp" width={32} height={32} alt=""
                    fallback={Array.from(p.title)[0]}/></span><strong>{p.title}</strong>{p.friend&&<small>친구</small>}<ChevronRight size={14}/>
            </Button>
            {!p.mine && <Button size="text" variant="custom" className={s.follow} aria-pressed={p.following} onClick={follow}>{p.following?'팔로잉':'팔로우'}</Button>}
            {!photo && save}
            <MoreButton variant="custom" aria-label="후기 더보기" onClick={menu} iconSize={20}/>
        </div>
        {photo && <div className={s.media} data-photo="">
            <Button variant="custom" className={s.cover} onClick={detail}><Photo post={p} space={space}/></Button>
            {save}
        </div>}
        <Button variant="custom" className={s.description} onClick={detail}>
            <span className={s.row}><b>{p.name}</b>{p.average!=null && <b><PairScore score={p.average} compact/></b>}</span>
            <span className={s.region}><MapPin size={14}/>{p.address.split(' ').slice(0,2).join(' ')} {heading && <strong>{heading}</strong>}</span>
            {p.reviews.filter(r=>r.reason || r.comment).map((r,i)=><span key={i}>{r.reason || r.comment}</span>)}
            {p.tags.length>0 && <span className={s.tags}>{p.tags.map(reviewHashtag).join('  ')}</span>}
        </Button>
    </article>
}

export function PublicDetail({post,space,close,pick,bookmarked}:{bookmarked?:boolean;post:Post;space:string;close:()=>void;pick:()=>void}) {
    return <BottomSheet title={post.name} close={close}>
        <PublicContent post={post} space={space}/>
        {!post.mine && <BottomCTA><Button variant="primary" disabled={bookmarked===undefined&&post.saved} onClick={pick}>{bookmarked!==undefined?(bookmarked?'저장 취소':'저장'):post.saved?'저장됨':'데이트 픽에 담기'}</Button></BottomCTA>}
    </BottomSheet>
}

export function PublicContent({post,space}:{post:Post;space:string}) {
    const first=post.reviews[0]?.vote
    const shared=post.reviews.length===2 && first && first===post.reviews[1].vote ? first : null
    return <>
        {post.photos.length>0 && <div className={s.slider}>{post.photos.map((id,i)=><div key={id}>
            <SkeletonImage src={imageUrl(space,post.id,id,true)} alt={post.name+' '+(i+1)} fill unoptimized/>
        </div>)}</div>}
        <b>{post.title}</b>
        {post.address && <p>{post.address}</p>}
        {post.average!=null && <strong><PairScore score={post.average} compact/></strong>}
        {shared && <b>{{yes:'둘 다 추천해요',neutral:'둘 다 보통이에요',no:'둘 다 아쉬웠어요'}[shared]}</b>}
        {post.reviews.filter(r=>r.reason||r.comment||r.scores?.length||(!shared&&r.vote)).map((r,i,list)=><div key={i} className={s.group}>
            {list.length>1 && <small>{i===0?'첫 번째 후기':'두 번째 후기'}</small>}
            {!shared && r.vote && <b>{{yes:'추천해요',neutral:'보통이에요',no:'아쉬웠어요'}[r.vote]}</b>}
            {r.reason && <p>{r.reason}</p>}
            {r.comment && <p>{r.comment}</p>}
            {r.scores?.map(score=><div className={s.row} key={score.label}><span>{score.label}</span><b>{score.value.toFixed(1)}</b></div>)}
        </div>)}
        {post.tags.length>0 && <p>{post.tags.map(reviewHashtag).join(' ')}</p>}
        {!!post.answered && <p>함께 추천한 커플 {post.agreed} / {post.answered}</p>}
    </>
}

export function AddPick({close,save,busy,error}:{close:()=>void;save:(label:string,area:string)=>void;busy:boolean;error:string}) {
    const [label,set]=useState('')
    const [area,select]=useState('')
    return <BottomSheet title="데이트 픽에 담기" close={close} busy={busy}>
        <label>지역<Select value={area} onChange={e=>select(e.target.value)}>
            <option value="">시도 선택</option>{REGION_NAMES.map(n=><option key={n}>{n}</option>)}
        </Select></label>
        <label>장소명<Input placeholder="우리만의 장소 이름" value={label} maxLength={76}
            onChange={e=>set(e.target.value)}/></label>
        {error && <p role="alert">{error}</p>}
        <BottomCTA><Button variant="primary" isLoading={busy} disabled={!label.trim()||!area}
            onClick={()=>save(label,area)}>저장하기</Button></BottomCTA>
    </BottomSheet>
}

export function More({next}:{next:()=>void}) {
    const ref=useRef<HTMLDivElement>(null)
    useEffect(()=>{
        if(!ref.current||typeof IntersectionObserver==='undefined')return
        const watcher=new IntersectionObserver(entries=>{
            if(entries.some(e=>e.isIntersecting)){watcher.disconnect();next()}
        })
        watcher.observe(ref.current)
        return ()=>watcher.disconnect()
    },[next])
    return <div ref={ref}><Button variant="neutral" onClick={next}>추천 더 보기</Button></div>
}
