import { Skeleton } from '@/features/v2/ui/Skeleton'
import { useState } from 'react'
import { initialRubrics, updateRubric, writerCategory, writerRubric } from './utils/writer.utils'
import type { Place, Tag } from '../types'
import type { Session } from './types/ui.types'
import { copy, categories, categoryKeys } from './const/journal.const'
import { message } from './utils/journal.utils'
import { meanScore } from './utils/ratings'
import { Modal } from './Modal'
import { Art } from './Art'
import { Photos } from './Photos'
import { consentChanged, photoConsents } from './utils/photoVisibility.utils'
import { ReviewStars } from './ReviewStars'
import styles from './Journal.module.scss'
import s from './Memory.module.scss'
import w from './Writer.module.scss'

interface Props { place:Place; tags:Tag[]; session:Session; close:()=>void; pending:boolean }

export const Writer = ({place, tags, session, close, pending}:Props) => {
    const [original,setOriginal] = useState(place)
    const my = original.myReview
    const [choice,setChoice] = useState(place.category)
    const [drafts,setDrafts] = useState(()=>initialRubrics(place))
    const {canChoose, category} = writerCategory(place,choice)
    const rubric = writerRubric(category,drafts,tags)
    const metrics = rubric?.metrics ?? []
    const selected = rubric?.selected ?? []
    const changed = original.autoCategory && place.partnerRated && !canChoose && category!==choice && choice!=='pending'
    const [comment,setComment] = useState(my?.comment ?? '')
    const [consents,setConsents] = useState<Record<string,boolean>>({})
    const [error,setError] = useState<{category:Place['category'];text:string}>()
    const [uploading,setUploading] = useState(false)
    const [dirty,setDirty] = useState(false)
    const sharingChanged = consentChanged(original.photos,place.photos)
    const conflict = sharingChanged || JSON.stringify(my??null)!==JSON.stringify(place.myReview??null)
    const canDismiss = () => !dirty || window.confirm(copy.discard)
    const missing = metrics.filter(m=>!m.score)
    const rating = meanScore(metrics.map(m=>m.score))
    const photos = (place.photos??[]).filter(p=>p.mine)
    const count = Array.from(comment).length
    const todo = [
        missing.length && ['별점 '+missing.length+'개','metrics'],
        !selected.length && ['좋았던 점','tags'],
        (!comment.trim() || count>40) && ['한 줄 후기','line'],
        !photos.length && ['사진','files'],
    ].filter((pair):pair is string[]=>Array.isArray(pair))
    const locked = session.busy || pending || uploading
    const submit = async () => {
        if(!rubric || todo.length || conflict || locked) return
        const photoCategories = Object.fromEntries(photos.map(p=>[p.id,p.category??'private']))
        const response = await session.save('review', {id:place.id, version:place.version, rating,
            metrics, tagIds:selected, comment:comment.trim(),photoCategories,photoConsents:photoConsents(photos,consents)})
        if (response.ok) close()
        else setError({category,text:message(response)})
    }
    return <Modal back title={my?'후기 수정':'후기 남기기'} className={s.writer} busy={uploading||session.busy} close={close} canDismiss={canDismiss}>
        <div className={s.identity}>
            <Art category={category}/>
            <div><strong>{place.name}</strong><small>{!canChoose && categories[category]+'\u2002'}{place.region}</small></div>
        </div>
        {canChoose && <section className={w.category}>
            <h3>{rubric?'후기 종류':'후기 종류를 선택해 주세요'}</h3>
            <div className={styles.switches} role="group" aria-label="후기 종류">
                {categoryKeys.map(key=><button key={key} type="button" aria-pressed={category===key}
                    disabled={locked} onClick={()=>{setChoice(key);setError(undefined)}}>
                    {categories[key]}
                </button>)}
            </div>
        </section>}
        {rubric && <>
            <section id="metrics" tabIndex={-1}>
                <div className={s.between}><h3>항목별 별점</h3>
                    {!missing.length && <strong>평균 {rating.toFixed(1)}</strong>}</div>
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
                        return <button key={id} aria-pressed={checked} disabled={!checked&&selected.length>=5}
                            onClick={()=>{
                                setDirty(true)
                                const next=checked?selected.filter(v=>v!==id):[...selected,id]
                                setDrafts(prev=>updateRubric(prev,rubric.category,{selected:next}))
                            }}>
                            {checked?'✓ ':''}{label}
                        </button>
                    })}
                </div>
            </section>
            <label><span className={s.between}>한 줄 후기 <small>{count} / 40</small></span>
                <input id="line" value={comment} onChange={e=>{setDirty(true);setComment(Array.from(e.target.value).slice(0,40).join(''))}}/>
            </label>
            <div id="files" tabIndex={-1}>
                <Photos place={place} session={session} uploading={uploading || pending} setUploading={setUploading}
                    review={{draft:consents, apply:changes=>{
                        setDirty(true)
                        setConsents(previous=>({...previous,...changes}))
                    }}}/>
            </div>
            {conflict && <section className={styles.box}>
                <b>{sharingChanged ? '다른 화면에서 사진 공유 설정이 바뀌었어요.' : '다른 화면에서 내 후기가 바뀌었어요.'}</b>
                <p>{place.myReview ? place.myReview.rating + '점\u2002' + place.myReview.comment : '현재 내 후기가 없어요.'}</p>
                <button onClick={()=>{
                    if (sharingChanged) setConsents({})
                    setOriginal(place)
                    setError(undefined)
                }}>{sharingChanged ? '최신 공유 설정으로 이어가기' : '확인하고 작성 이어가기'}</button>
            </section>}
            <footer className={s.save}>
                {changed && !drafts[rubric.category] && <p role="status">
                    상대가 먼저 {categories[category]} 후기를 남겼어요. 별점과 태그를 확인해 주세요.
                </p>}
                {error?.category===category && <p role="alert">{error.text}</p>}
                {!!todo.length && <div>남은 항목 {todo.map(([label,id])=><button key={id} onClick={()=>{
                    const el=document.getElementById(id)
                    el?.focus()
                    el?.scrollIntoView({block:'center'})
                }}>{label}</button>)}</div>}
                <button disabled={!!todo.length || locked || conflict} className={styles.primary} onClick={submit}>
                    {session.busy ? <Skeleton variant="action" label={copy.busy}/> : place.myRated ? '변경 저장하기' : '저장하고 함께 보기'}
                </button>
            </footer>
        </>}
    </Modal>
}
