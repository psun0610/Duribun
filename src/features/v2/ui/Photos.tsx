import { useState, useRef, useEffect, type ChangeEvent } from 'react'
import { LockKeyhole, UsersRound, X } from 'lucide-react'
import { photoUrl, type Place } from '../types'
import type { Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { preparePhoto } from './utils/photo.utils'
import { readCaptureDate } from './utils/photoDate.utils'
import { uploadBatch } from './utils/uploadCover'
import { PhotoDatePrompt } from './PhotoDatePrompt'
import { SkeletonImage } from './SkeletonImage'
import { PhotoPreview } from './PhotoPreview'
import { type PhotoDraft, visibilityLabel, photoConsents } from './utils/photoVisibility.utils'
import { Gallery } from './Gallery'
import { Skeleton } from './Skeleton'
import loadingStyle from './Skeleton.module.scss'
import s from './Memory.module.scss'
import styles from './Journal.module.scss'

interface Props {
    session:Session
    place:Place
    review?:{
        draft:Record<string,boolean>
        apply:(changes:Record<string,boolean>)=>void
        selectionError:string
        setSelectionError:(error:string)=>void
    }
    uploading:boolean
    setUploading:(value:boolean)=>void
}

export const Photos = ({session, place, review, uploading, setUploading}: Props) => {
    const [id, setId] = useState<string>()
    const [error, setError] = useState('')
    const [coverIssue,setCoverIssue] = useState<{photoId:string;message:string}>()
    const [unsorted,setUnsorted]=useState<{ids:string[];cover?:string}>()
    const batch=useRef<ReturnType<typeof uploadBatch>|undefined>(undefined)
    const [suggestion,setSuggestion] = useState<{date:string;original:string|null}>()
    const earliest=useRef<string|undefined>(undefined)
    const photos = place.photos?.filter(photo => photo.mine) ?? []
    const imageUrl = session.api.photo ?? photoUrl
    const current = photos.find(photo => photo.id === id)
    const locked = session.busy || uploading
    const remaining = 10-photos.length

    const included = photoConsents(photos,review?.draft)
    const working = useRef(false)
    const field=useRef<HTMLElement>(null)
    const urls=useRef(new Set<string>())
    const [preview,setPreview]=useState<{items:PhotoDraft[];initial:number;editing:boolean;notice:string}>()
    const focusOnReturn=useRef(false)
    useEffect(()=>{
        const local=urls.current
        return ()=>{local.forEach(url=>URL.revokeObjectURL(url));local.clear()}
    },[])

    const handleClose = () => {
        batch.current=undefined
        urls.current.forEach(url=>URL.revokeObjectURL(url))
        urls.current.clear()
        setPreview(undefined)
        if(focusOnReturn.current){
            requestAnimationFrame(()=>{
                field.current?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
            })
        }
        focusOnReturn.current=false
    }

    const handlePreview = (index:number) => {
        if (locked || working.current) return
        if (!review) return setId(photos[index].id)
        const items = photos.map(photo=>({id:photo.id,src:imageUrl(photo.path),thumb:imageUrl(photo.path,true),
            included:included[photo.id]}))
        setPreview({items,initial:index,editing:true,notice:''})
    }
    const chooseCover = async (photoId:string,version:number) => {
        try {
            const result=await session.save('setCover',{id:place.id,photoId,version})
            if (result.ok) return setCoverIssue(undefined)
            if (result.error==='not_found') {
                setCoverIssue(undefined)
                return setError('대표로 선택한 사진을 찾을 수 없어요.')
            }
            setCoverIssue({photoId,message:result.error==='conflict'
                ? '장소 정보가 바뀌어 대표 사진을 변경하지 않았어요.'
                : '사진은 추가했지만 대표 사진을 설정하지 못했어요.'})
        } catch {
            setCoverIssue({photoId,message:'사진은 추가했어요. 대표 사진 설정을 다시 확인해 주세요.'})
        }
    }
    const retryCover = async () => {
        if (working.current || locked || !coverIssue || !photos.some(p=>p.id===coverIssue.photoId)) return
        working.current=true
        setUploading(true)
        try { await chooseCover(coverIssue.photoId,place.version) }
        finally { working.current=false;setUploading(false) }
    }
    const saveOrder=async(ids:string[],version:number,cover?:string)=>{
        const result=await session.save('orderPhotos',{id:place.id,photoIds:ids,version}).catch(()=>({ok:false}))
        if(!result.ok) return setUnsorted({ids,cover})
        setUnsorted(undefined)
        if(cover) await chooseCover(cover,version+1)
    }
    const retryOrder=async()=>{
        if(!unsorted || working.current || locked) return
        working.current=true
        setUploading(true)
        try{await saveOrder(unsorted.ids,place.version,unsorted.cover)}
        finally{working.current=false;setUploading(false)}
    }
    const handleConfirm = async (items:PhotoDraft[],cover?:string,reordered?:boolean) => {
        let saved=0
        if (!review || locked || working.current) return {saved,error:'잠시 후 다시 시도해 주세요.'}
        if (preview?.editing) {
            const changes = items.filter((item,index) => item.included !== preview.items[index].included)
            if (changes.some(item => included[item.id] === undefined))
                return {saved,error:'사진이 삭제됐어요. 취소하고 다시 확인해 주세요.'}
            if (changes.length) review.apply(Object.fromEntries(changes.map(item => [item.id,item.included])))
            return {saved:items.length}
        }
        if (items.length>remaining) return {saved,error:'사진은 10장까지 추가할 수 있어요.'}
        working.current=true
        setUploading(true)
        try {
            for(const item of items){
                if(!item.file || !field.current) return {saved,error:'사진을 다시 골라 주세요.'}
                const response=await session.save('upload',{id:place.id,capturedOn:item.capturedOn},item.file)
                if(!response.ok) return {saved,error:message(response)}
                saved++
                batch.current?.added(item.id,response.photoId)
                const day = item.capturedOn
                if(day && (!earliest.current || day<earliest.current)) {
                    earliest.current=day
                    if(place.kind==='visited' && (!place.date || day<place.date))
                        setSuggestion({date:day,original:place.date})
                }
                focusOnReturn.current=true
                if (response.photoId) review.apply({[response.photoId]:item.included})
                else if(item.included) setError('추가된 사진의 공유 범위를 다시 확인해 주세요.')
            }
            if (reordered && field.current) {
                const order=batch.current?.order()
                if(order) await saveOrder(order.photoIds,order.version,cover?batch.current?.selection(cover)?.photoId:undefined)
                else setError('사진은 추가했어요. 장소 상세에서 순서를 확인해 주세요.')
            } else if (cover && field.current) {
                const choice=batch.current?.selection(cover)
                if (choice) await chooseCover(choice.photoId,choice.version)
                else setError('사진은 추가했어요. 장소 상세에서 대표 사진을 선택해 주세요.')
            }
            return {saved}
        } catch {
            return {saved,error:'연결 상태를 확인해 주세요.'}
        } finally {working.current=false;setUploading(false)}
    }

    const handleSelection = async (event:ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        if (!files.length || locked || working.current || preview) return
        if (!review && files.length>remaining) return setError('사진을 '+remaining+'장까지 골라 주세요.')
        if (review) batch.current=uploadBatch(place.version,place.photos)
        earliest.current=undefined
        setSuggestion(undefined)
        working.current=true
        setError('')
        review?.setSelectionError('')
        setUploading(true)
        const failures = new Set<string>()
        const items:PhotoDraft[]=[]
        try {
            let count=0
            for (const source of files) {
                if (count>=remaining) {
                    failures.add('사진은 10장까지 추가할 수 있어요.')
                    break
                }
                const result = await preparePhoto(source).catch(()=>({error:'이 사진을 열 수 없어요. 다른 사진을 골라 주세요.'}))
                if (!field.current) return
                if ('error' in result) {
                    failures.add(result.error)
                    continue
                }
                count++
                const capturedOn = await readCaptureDate(source)
                if(review){
                    const src=URL.createObjectURL(result.file)
                    urls.current.add(src)
                    items.push({id:src,src,file:result.file,capturedOn,included:false})
                } else {
                    const response=await session.save('upload',{id:place.id,capturedOn},result.file)
                    if(!response.ok) {
                        failures.add(message(response))
                        break
                    }
                }
            }
        } catch {
            failures.add('사진을 열지 못했어요. 다른 사진을 골라 주세요.')
        } finally {
            const notice=[...failures].join(' ')
            working.current=false
            if(items.length) setPreview({items,initial:0,editing:false,notice})
            else if (review) review.setSelectionError(notice)
            else setError(notice)
            setUploading(false)
        }
    }

    const remove = async (current: typeof photos[number]) => {
        if (locked || !current?.mine || !window.confirm(copy.removePhoto)) return
        setError('')
        const response = await session.save('deletePhoto', { id:place.id, photoId:current.id })
        if (response.ok) {
            if (coverIssue?.photoId===current.id) setCoverIssue(undefined)
            setId(undefined)
        }
        else setError(message(response))
    }

    return <section ref={field} className={s.photoField}>
        <h3 aria-live="polite">{review ? copy.placePhoto : '사진'} <small>{photos.length} / 10장</small></h3>
        <div className={s.uploads} aria-busy={uploading}>
            {photos.map((item,index)=><div key={item.id}>
                <button type="button" className={loadingStyle.preview} disabled={locked} onClick={()=>handlePreview(index)}>
                    <SkeletonImage src={imageUrl(item.path,true)} width={120} height={120} unoptimized alt={'내 사진 '+(index+1)}/>
                    {review && <span className={s.scope} aria-label={visibilityLabel(included[item.id])} role="img">
                        {included[item.id]?<UsersRound size={14}/>:<LockKeyhole size={13}/>}
                    </span>}
                </button>
                <button type="button" aria-label={'내 사진 '+(index+1)+' 삭제'} disabled={locked} onClick={()=>remove(item)}><X size={16} aria-hidden/></button>
            </div>)}
            {remaining>0 && <label className={styles.upload}>
                {uploading ? <Skeleton variant="image"/> : <span className={s.addPhoto} aria-hidden="true">
                    <svg className={s.addBorder} width="100%" height="100%" fill="none">
                        <rect x="1.25" y="1.25" width="100%" height="100%" rx="13" />
                    </svg>
                    <svg className={s.addIcon} viewBox="0 0 48 44" width="48" height="44" fill="none">
                        <rect x="5" y="5" width="29" height="29" rx="6" transform="rotate(-12 19.5 19.5)" fill="var(--primary-tint)" stroke="currentColor" strokeWidth="2.2"/>
                        <g stroke="currentColor" strokeWidth="2.3" strokeLinejoin="round">
                            <rect x="10" y="9" width="30" height="28" rx="6" fill="white"/>
                            <path d="m11 30 8-8a2 2 0 0 1 2.8 0l5 5 3-3a2 2 0 0 1 2.8 0l6.5 6.5"/>
                        </g>
                        <circle cx="30.5" cy="17.5" r="2.8" fill="currentColor"/>
                        <circle cx="37" cy="33" r="10" fill="var(--primary)" stroke="white" strokeWidth="2"/>
                        <path d="M37 28.7v8.6m-4.3-4.3h8.6" stroke="white" strokeLinecap="round" strokeWidth="2.3"/>
                    </svg>
                    사진 추가
                </span>}
                <input type="file" multiple aria-label="사진 추가" disabled={locked}
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    onChange={handleSelection}/>
            </label>}
        </div>
        {review?.selectionError && <>
            <p role="alert">{review.selectionError}</p>
            <button type="button" disabled={locked} onClick={()=>review.setSelectionError('')}>
                {photos.length ? copy.cancelPhoto : copy.skipPhoto}
            </button>
        </>}
        {error && <p role="alert">{error}</p>}
        {unsorted && !preview && <div>
            <p role="alert">사진은 추가했지만 순서를 저장하지 못했어요.</p>
            {unsorted.ids.length===place.photos?.length && unsorted.ids.every(id=>place.photos?.some(p=>p.id===id))
                ? <button type="button" className={styles.primary} onClick={retryOrder} disabled={locked}>사진 순서 다시 저장</button>
                : <p>장소 상세에서 사진 순서를 다시 확인해 주세요.</p>}
        </div>}
        {coverIssue && !preview && <div>
            <p role="alert">{coverIssue.message}</p>
            <button type="button" className={styles.primary} onClick={retryCover}
                disabled={locked || !photos.some(p=>p.id===coverIssue.photoId)}>대표 사진 다시 설정</button>
        </div>}
        {preview && <PhotoPreview photos={preview.items} initial={preview.initial} editing={preview.editing} notice={preview.notice}
            close={handleClose} confirm={handleConfirm}/>}
        {place.kind==='visited' && suggestion && suggestion.original===place.date && !preview &&
            <PhotoDatePrompt session={session} date={suggestion.date}
            place={place} pending={uploading} close={()=>setSuggestion(undefined)}/>}
        {current && <Gallery photos={photos} initial={photos.indexOf(current)} url={imageUrl} close={()=>setId(undefined)}/>}
    </section>
}
