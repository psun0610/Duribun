import { Plus, Minus } from 'lucide-react'
import { QuickRating, RecommendationPicker } from './ReviewFields'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PlaceSummary } from './PlaceSummary'
import { Button } from '@/components/ui/Button'
import { usePushSeen } from './hooks/usePushSeen'
import { Checkbox } from '@/components/ui/Field'
import { ReviewScope } from './social/ReviewScope'
import { Sharing } from './social/Discover'
import { Check, ChevronDown } from 'lucide-react'
import { useContext, useState } from 'react'
import { ReviewTransfer } from './hooks/useReviewTransfer'
import { retainedPhotos } from './utils/saveReviewDraft'
import { initialRubrics, updateRubric, writerCategory, writerRequirements, writerRubric } from './utils/writer.utils'
import { type Recommendation, type Place, type Tag } from '../types'
import type { PendingPhoto, Session } from './types/ui.types'
import { copy, categories, categoryKeys } from './const/journal.const'
import { message } from './utils/journal.utils'
import { meanScore } from './utils/ratings'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Photos } from './Photos'
import { consentChanged, photoConsents } from './utils/photoVisibility.utils'
import { ReviewComment } from './ReviewComment'
import { ReviewStars } from './ReviewStars'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'
import w from './Writer.module.scss'

const tagText:Record<string,string>={
    '분위기':'분위기가 좋아요', '재미':'재미있어요', '예약 추천':'예약을 추천해요',
    '사진 명소':'사진이 잘 나와요', '데이트 추천':'데이트하기 좋아요','다시 가고 싶음':'또 가고 싶어요',
    '맛':'맛있어요','서비스':'친절해요','가격':'가격이 좋아요','뷰':'전망이 좋아요',
}

const reasons={
    yes:['기념일에 좋아요','평일에 추천','대중교통 추천'],
    neutral:['평일에 추천','예약하면 좋아요','대중교통 추천'],
    no:['대기가 길어요','주차가 어려워요','대화하기 어려워요'],
}

interface Props { place:Place; tags:Tag[]; session:Session; close:()=>void; pending:boolean; fromDetail?:boolean }

export const Writer = (props:Props) => {
    const queue = useContext(ReviewTransfer)
    if (queue?.transfer) {
        const {job,error} = queue.transfer
        return <BottomSheet pagePath={`/app/journal/place/${props.place.id}/write`} steps={props.fromDetail?2:1} back close={props.close}
            title={error?'저장하지 못한 후기가 있어요':'후기 저장 중'}>
            <p role="status">{job.place.name}</p>
            {error && <Button variant="primary" onClick={queue.edit}>이어서 수정</Button>}
        </BottomSheet>
    }
    return <Editor {...props}/>
}

const Editor = ({place, tags, session, close, pending, fromDetail}:Props) => {
    const seen = usePushSeen<HTMLDivElement>(session.push, !place.myRated && place.partnerRated ? 2 : 0, place.id)
    const queue = useContext(ReviewTransfer)
    const resume = queue?.resume?.place.id === place.id ? queue.resume : undefined
    const [sharing,setSharing]=useState(false)
    const [simple,setSimple]=useState(()=>resume ? resume.input.reviewMode==='simple' : !place.myReview?.metrics.length)
    const [quick,setQuick]=useState(()=>resume?.input.reviewMode==='simple' ? Number(resume.input.rating)
        : place.myReview?.metrics.length ? 0 : place.myReview?.rating ?? 0)
    const [recommendation,setRecommendation]=useState<Recommendation|null>(()=>resume
        ? (resume.input.recommendation as Recommendation | null) : place.myReview?.recommendation ?? null)
    const [reason,setReason]=useState<string|null>(()=>resume
        ? (resume.input.reason as string|null) : place.myReview?.reason ?? null)
    const [shareComment,setShareComment]=useState(()=>resume ? resume.input.shareComment===true : !!place.myReview?.shareComment)
    const [files,setFiles] = useState<PendingPhoto[]>(()=>resume?.pending.filter(item=>!resume.uploaded?.has(item.id)) ?? [])
    const [original,setOriginal] = useState(resume?.place ?? place)
    const my = original.myReview
    const [choice,setChoice] = useState(resume?.form.choice ?? place.category)
    const [drafts,setDrafts] = useState(()=>resume?.form.drafts ?? initialRubrics(place))
    const {canChoose, category} = writerCategory(place,choice)
    const rubric = writerRubric(category,drafts,tags)
    const metrics = rubric?.metrics ?? []
    const selected = rubric?.selected ?? []
    const changed = original.autoCategory && place.partnerRated && !canChoose && category!==choice && choice!=='pending'
    const [comment,setComment] = useState(resume?.form.comment ?? my?.comment ?? '')
    const [consents,setConsents] = useState<Record<string,boolean>>(()=>{
        const values = {...resume?.form.consents}
        for (const item of resume?.pending ?? []) {
            const saved = resume?.uploaded?.get(item.id)
            if (saved) values[saved]=item.included
        }
        return values
    })
    const [error,setError] = useState<{category:Place['category'];text:string}>()
    const [uploading,setUploading] = useState(false)
    const [selectionError,setSelectionError] = useState('')
    const [dirty,setDirty] = useState(!!resume)
    const sharingChanged = consentChanged(original.photos,place.photos)
    const conflict = sharingChanged || JSON.stringify(my??null)!==JSON.stringify(place.myReview??null)
    const canDismiss = () => !dirty || window.confirm(copy.discard)
    const {missing,count} = writerRequirements(metrics,selected,comment)
    const [showComment,setShowComment]=useState(!!comment)
    const rating = simple ? quick : meanScore(metrics.map(m=>m.score))
    const photos = (place.photos??[]).filter(p=>p.mine)
    const locked = session.busy || pending || uploading
    const ready = simple ? quick>0 : !missing && !!metrics.length
    const canSave = ready && count<=300 && !locked && !conflict && !selectionError && !queue?.transfer
    const finish = () => {
        if (resume) queue?.clearResume()
        close()
    }
    const submit = async () => {
        if(!rubric || !canSave) return
        setError(undefined)
        const photoCategories = Object.fromEntries(photos.map(p=>[p.id,p.category??'private']))
        const input = {id:place.id, version:place.version, rating,
            reviewMode:simple?'simple':'detailed',reviewCategory:category,
            recommendation,reason,shareComment:!!comment.trim() && shareComment,
            metrics:simple?[]:metrics, tagIds:selected, comment:comment.trim(),photoCategories,photoConsents:photoConsents(photos,consents)}
        if (queue && (files.length || photos.length || resume)) {
            const retained = resume && retainedPhotos(resume,photos)
            const pinned = (record:Place)=>record.photos?.find(p=>p.cover)?.id
            const newCover = files.some(p=>p.cover)
            const changedCover = pinned(original)!==pinned(place) &&
                (newCover || retained?.some(p=>p.cover))
            const keep = changedCover && !window.confirm('대표 사진이 바뀌었어요. 이번에 선택한 사진으로 바꿀까요?')
            queue.start({place,input,
                pending:keep ? files.map(p=>({...p,cover:false})) : files,
                retained:newCover || keep ? retained?.map(p=>({...p,cover:false})) : retained,
                form:{comment,choice,drafts,consents}})
            return
        }
        const response = await session.save('review',input)
        if (response.ok) finish()
        else setError({category,text:message(response)})
    }
    return <BottomSheet pagePath={`/app/journal/place/${place.id}/write`} steps={fromDetail ? 2 : 1} back title={my?'후기 수정':'별점 남기기'} className={s.writer} busy={uploading||session.busy} close={finish} canDismiss={canDismiss}>
        <div className={w.summary}><PlaceSummary ref={seen} session={session} place={{...place,category}} variant="review"/></div>
        {canChoose && <section className={w.category}>
            <h3>{rubric?'후기 종류':'후기 종류를 선택해 주세요'}</h3>
            <SegmentedControl variant="neutral" className={styles.switches} ariaLabel="후기 종류"
                value={category} disabled={locked} onChange={key=>{setChoice(key);setError(undefined)}}
                options={categoryKeys.map(value=>({value,label:categories[value]}))}/>
        </section>}
        {rubric && <>
            <QuickRating score={simple ? quick : metrics.find(m=>m.label==='만족도')?.score ?? 0} change={value=>{
                setDirty(true)
                if (simple) setQuick(value)
                else setDrafts(prev=>updateRubric(prev,rubric.category,{
                    scores:{...prev[rubric.category]?.scores,만족도:value},
                }))
            }}/>
            <div className={w.rubric}>
                <Button variant="neutral" disabled={locked} aria-expanded={!simple} onClick={()=>{
                    if(simple && quick) setDrafts(prev=>updateRubric(prev,rubric.category,{
                        scores:{...prev[rubric.category]?.scores,만족도:quick},
                    }))
                    if(!simple) setQuick(metrics.find(m=>m.label==='만족도')?.score??0)
                    setSimple(!simple)
                    setDirty(true)
                }}>상세 평가{!simple && ready && <strong>평균 {rating.toFixed(1)}</strong>}<ChevronDown aria-hidden size={17}/></Button>
                {!simple && <section id="metrics" tabIndex={-1}>

                {metrics.filter(metric=>metric.label!=='만족도').map(({label,score})=><ReviewStars key={category+label} label={label} score={score}
                    change={v=>{
                        setDirty(true)
                        setDrafts(prev=>updateRubric(prev,rubric.category,{scores:{...prev[rubric.category]?.scores,[label]:v}}))
                    }}/>)}
            </section>}
            </div>
            <div className={w.commentGroup}>
                <Button variant="ghost" className={w.fold} aria-expanded={showComment} onClick={()=>setShowComment(!showComment)}>
                    한 줄 후기 남기기{showComment?<Minus size={18}/>:<Plus size={18}/>}
                </Button>
                {showComment && <ReviewComment value={comment} count={count} change={text=>{setDirty(true);setComment(text)}}/>}
            </div>
            {(!simple || showComment) && rubric.choices.length>0 && <section id="tags" aria-label="후기 태그" tabIndex={-1} className={w.preferences}>
                <div className={w.chips}>
                    {rubric.choices.map(({id,label})=>{
                        const checked=selected.includes(id)
                        return <Button variant="neutral" key={id} leftIcon={<Check aria-hidden/>} aria-pressed={checked} disabled={!checked&&selected.length>=5}
                            onClick={()=>{
                                setDirty(true)
                                const next=checked?selected.filter(v=>v!==id):[...selected,id]
                                setDrafts(prev=>updateRubric(prev,rubric.category,{selected:next}))
                            }}>
                            {tagText[label]??label}
                        </Button>
                    })}
                </div>
                {selected.length>=5 && <small>최대 5개까지 선택할 수 있어요.</small>}
            </section>}
            <section className={w.verdict}>
                <RecommendationPicker value={recommendation}
                    change={value=>{setDirty(true);setReason(null);setRecommendation(value)}}/>
                {recommendation && <div className={w.chips} role="group" aria-label="선택한 이유">
                    {reasons[recommendation].map(label=><Button key={label} variant="neutral"
                        aria-pressed={reason===label} onClick={()=>{setDirty(true);setReason(reason===label ? null : label)}}>
                        {label}
                    </Button>)}
                </div>}
            </section>
            <Photos place={place} session={session} uploading={uploading} setUploading={setUploading}
                review={{pending:files,setPending:items=>{setDirty(true);setFiles(items)},draft:consents, selectionError, setSelectionError, apply:changes=>{
                    setDirty(true)
                    setConsents(previous=>({...previous,...changes}))
                }}}/>
            <section className={w.publicity}>
                <ReviewScope key={place.id+String(sharing)} session={session} entry={place.id}
                    direct={!place.providerId} open={()=>setSharing(true)} locked={locked} vote={!!recommendation}
                    photos={files.filter(p=>p.included).length+Object.values(photoConsents(photos,consents)).filter(Boolean).length}
                    hasComment={shareComment && !!comment.trim()} details={!simple} tags={!!selected.length}/>
                {!!place.providerId && !!comment.trim() && <label><Checkbox checked={shareComment} onChange={e=>{
                    setDirty(true)
                    setShareComment(e.target.checked)
                }}/>공유할 때 내 한 줄 후기 포함</label>}
            </section>
            {sharing && <Sharing session={session} close={()=>setSharing(false)} placeId={place.id}/>}
            {conflict && <section className={styles.box}>
                <b>{sharingChanged ? '다른 화면에서 사진 공유 설정이 바뀌었어요.' : '다른 화면에서 내 후기가 바뀌었어요.'}</b>
                <p>{place.myReview ? place.myReview.rating + '점\u2002' + place.myReview.comment : '현재 내 후기가 없어요.'}</p>
                <Button variant="neutral" onClick={()=>{
                    if (sharingChanged) setConsents({})
                    setOriginal(place)
                    setError(undefined)
                }}>{sharingChanged ? '최신 공유 설정으로 이어가기' : '확인하고 작성 이어가기'}</Button>
            </section>}
            <footer className={s.save} data-sheet-actions>
                {changed && !drafts[rubric.category] && <p role="status">
                    상대가 먼저 {categories[category]} 후기를 남겼어요. 별점과 태그를 확인해 주세요.
                </p>}
                {error?.category===category && <p role="alert">{error.text}</p>}
                <Button variant="primary" disabled={!canSave} onClick={submit}>
                    {!ready ? (simple?'별점을 골라 주세요':'항목별 별점을 골라 주세요') :
                        place.myRated ? '변경 저장하기' : '별점 저장'}
                </Button>
            </footer>
        </>}
    </BottomSheet>
}
