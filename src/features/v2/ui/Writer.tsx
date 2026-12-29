import { Button } from '@/components/ui/Button'
import { usePushSeen } from './hooks/usePushSeen'
import { Check } from 'lucide-react'
import { useContext, useState } from 'react'
import { ReviewTransfer } from './hooks/useReviewTransfer'
import { retainedPhotos } from './utils/saveReviewDraft'
import { initialRubrics, updateRubric, writerCategory, writerRequirements, writerRubric } from './utils/writer.utils'
import type { Place, Tag } from '../types'
import type { PendingPhoto, Session } from './types/ui.types'
import { copy, categories, categoryKeys } from './const/journal.const'
import { message } from './utils/journal.utils'
import { meanScore } from './utils/ratings'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { Art } from './Art'
import { Photos } from './Photos'
import { consentChanged, photoConsents } from './utils/photoVisibility.utils'
import { ReviewComment } from './ReviewComment'
import { ReviewStars } from './ReviewStars'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'
import w from './Writer.module.scss'

interface Props { place:Place; tags:Tag[]; session:Session; close:()=>void; pending:boolean; fromDetail?:boolean }

export const Writer = (props:Props) => {
    const queue = useContext(ReviewTransfer)
    if (queue?.transfer) {
        const {job,error} = queue.transfer
        return <BottomSheet steps={props.fromDetail?2:1} back close={props.close}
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
    const {missing,count,todo} = writerRequirements(metrics,selected,comment)
    const rating = meanScore(metrics.map(m=>m.score))
    const photos = (place.photos??[]).filter(p=>p.mine)
    const locked = session.busy || pending || uploading
    const canSave = !todo.length && !locked && !conflict && !selectionError && !queue?.transfer
    const finish = () => {
        if (resume) queue?.clearResume()
        close()
    }
    const submit = async () => {
        if(!rubric || !canSave) return
        setError(undefined)
        const photoCategories = Object.fromEntries(photos.map(p=>[p.id,p.category??'private']))
        const input = {id:place.id, version:place.version, rating,
            metrics, tagIds:selected, comment:comment.trim(),photoCategories,photoConsents:photoConsents(photos,consents)}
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
    return <BottomSheet steps={fromDetail ? 2 : 1} back title={my?'후기 수정':'후기 남기기'} className={s.writer} busy={uploading||session.busy} close={finish} canDismiss={canDismiss}>
        <div ref={seen} className={s.identity}>
            <Art category={category}/>
            <div><strong>{place.name}</strong><small>{!canChoose && categories[category]+'\u2002'}{place.region}</small></div>
        </div>
        {canChoose && <section className={w.category}>
            <h3>{rubric?'후기 종류':'후기 종류를 선택해 주세요'}</h3>
            <div className={styles.switches} role="group" aria-label="후기 종류">
                {categoryKeys.map(key=><Button variant="neutral" key={key} type="button" aria-pressed={category===key}
                    disabled={locked} onClick={()=>{setChoice(key);setError(undefined)}}>
                    {categories[key]}
                </Button>)}
            </div>
        </section>}
        {rubric && <>
            <section id="metrics" tabIndex={-1}>
                <div className={s.between}><h3>항목별 별점</h3>
                    {!missing && <strong>평균 {rating.toFixed(1)}</strong>}</div>
                {my && !my.metrics.length && <small>기존 총점은 {my.rating.toFixed(1)}점이에요. 항목별로 새로 평가해 주세요.</small>}
                {metrics.map(({label,score})=><ReviewStars key={category+label} label={label} score={score}
                    change={v=>{
                        setDirty(true)
                        setDrafts(prev=>updateRubric(prev,rubric.category,{scores:{...prev[rubric.category]?.scores,[label]:v}}))
                    }}/>)}
            </section>
            <section id="tags" tabIndex={-1}>
                <div className={s.between}><h3>좋았던 점</h3><small>1개 이상</small></div>
                {selected.length>=5 && <small>최대 5개까지 선택할 수 있어요.</small>}
                <div className={s.tags}>
                    {rubric.choices.map(({id,label})=>{
                        const checked=selected.includes(id)
                        return <Button variant="neutral" key={id} aria-pressed={checked} disabled={!checked&&selected.length>=5}
                            onClick={()=>{
                                setDirty(true)
                                const next=checked?selected.filter(v=>v!==id):[...selected,id]
                                setDrafts(prev=>updateRubric(prev,rubric.category,{selected:next}))
                            }}>
                            {checked && <Check size={14} aria-hidden/>}{label}
                        </Button>
                    })}
                </div>
            </section>
            <ReviewComment value={comment} count={count} change={text=>{setDirty(true);setComment(text)}}/>
            <Photos place={place} session={session} uploading={uploading} setUploading={setUploading}
                review={{pending:files,setPending:items=>{setDirty(true);setFiles(items)},draft:consents, selectionError, setSelectionError, apply:changes=>{
                    setDirty(true)
                    setConsents(previous=>({...previous,...changes}))
                }}}/>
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
                {!!todo.length && <div>남은 항목 {todo.map(([label,id])=><Button variant="neutral" key={id} onClick={()=>{
                    const el=document.getElementById(id)
                    el?.focus()
                    el?.scrollIntoView({block:'center'})
                }}>{label}</Button>)}</div>}
                <Button variant="primary" disabled={!canSave} onClick={submit}>
                    {place.myRated ? '변경 저장하기' : '저장하고 함께 보기'}
                </Button>
            </footer>
        </>}
    </BottomSheet>
}
