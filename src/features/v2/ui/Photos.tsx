import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Field'
import { useState, useRef, useEffect, type ChangeEvent } from 'react'
import { LockKeyhole, UsersRound, X } from 'lucide-react'
import { photoUrl, type Place } from '../types'
import type { PendingPhoto, Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { preparePhoto } from './utils/photo.utils'
import { readCaptureDate } from './utils/photoDate.utils'
import { SkeletonImage } from './SkeletonImage'
import { PhotoPreview } from './PhotoPreview'
import { SaveProgress } from './SaveProgress'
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
        pending:PendingPhoto[]
        setPending:(items:PendingPhoto[])=>void
        draft:Record<string,boolean>
        apply:(changes:Record<string,boolean>)=>void
        selectionError:string
        setSelectionError:(error:string)=>void
    }
    uploading:boolean
    setUploading:(value:boolean)=>void
}

// Object URLs belong to this view. Restored drafts provide Files, never stale URLs.
const PendingThumbnail = ({file,index}:{file:File;index:number}) => {
    const [src,setSrc]=useState('')
    useEffect(()=>{
        const url=URL.createObjectURL(file)
        const frame=requestAnimationFrame(()=>setSrc(url))
        return ()=>{
            cancelAnimationFrame(frame)
            URL.revokeObjectURL(url)
        }
    },[file])
    return src ? <SkeletonImage src={src} width={120} height={120} unoptimized alt={'새 사진 '+(index+1)}/> :
        <Skeleton variant="image"/>
}

export const Photos = ({session, place, review, uploading, setUploading}: Props) => {
    const [id, setId] = useState<string>()
    const [error, setError] = useState('')
    const pending=review?.pending ?? []
    const photos = place.photos?.filter(photo => photo.mine) ?? []
    const imageUrl = session.api.photo ?? photoUrl
    const current = photos.find(photo => photo.id === id)
    const locked = session.busy || uploading
    const total = photos.length+pending.length
    const remaining = 10-total

    const included = photoConsents(photos,review?.draft)
    const working = useRef(false)
    const field=useRef<HTMLElement>(null)
    const urls=useRef(new Set<string>())
    const [preview,setPreview]=useState<{items:PhotoDraft[];initial:number;editing:boolean;notice:string;reopen?:boolean;cover?:string}>()
    const focusOnReturn=useRef(false)
    useEffect(()=>{
        const local=urls.current
        return ()=>{local.forEach(url=>URL.revokeObjectURL(url));local.clear()}
    },[])

    const handleClose = () => {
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
    const previewFile = (file:File) => {
        const url=URL.createObjectURL(file)
        urls.current.add(url)
        return url
    }
    const editPending = (initial:number) => {
        if (locked || working.current || preview) return
        setPreview({initial,editing:false,notice:'',reopen:true,cover:pending.find(p=>p.cover)?.id,
            items:pending.map(item=>({...item,src:previewFile(item.file)}))})
    }
    const handleConfirm = async (items:PhotoDraft[],cover?:string) => {
        const saved=0
        if (!review || locked || working.current) return {saved,error:'잠시 후 다시 시도해 주세요.'}
        if (preview?.editing) {
            const changes = items.filter((item,index) => item.included !== preview.items[index].included)
            if (changes.some(item => included[item.id] === undefined))
                return {saved,error:'사진이 삭제됐어요. 취소하고 다시 확인해 주세요.'}
            if (changes.length) review.apply(Object.fromEntries(changes.map(item => [item.id,item.included])))
            return {saved:items.length}
        }
        const retained=preview?.reopen ? [] : pending
        if (photos.length+retained.length+items.length>10) return {saved,error:'사진은 10장까지 추가할 수 있어요.'}
        const additions:PendingPhoto[]=[]
        for (const {id,file,capturedOn,included} of items) {
            if (!file) return {saved,error:'사진을 다시 골라 주세요.'}
            additions.push({id,file,capturedOn,included,cover:cover===id})
        }
        // A later batch can replace the cover, or keep an earlier choice.
        review.setPending([...(cover ? retained.map(item=>({...item,cover:false})) : retained),...additions])
        focusOnReturn.current=true
        return {saved:items.length}
    }

    const handleSelection = async (event:ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.currentTarget.files ?? [])
        event.currentTarget.value = ''
        if (!files.length || locked || working.current || preview) return
        if (!review && files.length>remaining) return setError('사진을 '+remaining+'장까지 골라 주세요.')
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
                if (!field.current) return
                if(review){
                    items.push({id:crypto.randomUUID(),src:previewFile(result.file),file:result.file,capturedOn,included:false})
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
            setId(undefined)
        }
        else setError(message(response))
    }

    return <section ref={field} className={s.photoField}>
        <h3 aria-live="polite">{review ? copy.placePhoto : '사진'} <small>{total} / 10장</small></h3>
        <div className={s.uploads} aria-busy={uploading}>
            {photos.map((item,index)=><div key={item.id}>
                <Button variant="neutral" type="button" className={loadingStyle.preview} disabled={locked} onClick={()=>handlePreview(index)}>
                    <SkeletonImage src={imageUrl(item.path,true)} width={120} height={120} unoptimized alt={'내 사진 '+(index+1)}/>
                    {review && <span className={s.scope} aria-label={visibilityLabel(included[item.id])} role="img">
                        {included[item.id]?<UsersRound size={14}/>:<LockKeyhole size={13}/>}
                    </span>}
                </Button>
                <Button variant="neutral" type="button" aria-label={'내 사진 '+(index+1)+' 삭제'} disabled={locked} onClick={()=>remove(item)}><X size={16} aria-hidden/></Button>
            </div>)}
            {review && pending.map((item,index)=><div key={item.id}>
                <Button variant="neutral" type="button" className={loadingStyle.preview} disabled={locked} onClick={()=>editPending(index)}>
                    <PendingThumbnail file={item.file} index={index}/>
                    <span className={s.scope} aria-label={visibilityLabel(item.included)} role="img">
                        {item.included?<UsersRound size={14}/>:<LockKeyhole size={13}/>}
                    </span>
                    {item.cover && <span className={s.localCover}>대표</span>}
                </Button>
                <Button variant="neutral" type="button" aria-label={'새 사진 '+(index+1)+' 삭제'} disabled={locked}
                    onClick={()=>review.setPending(pending.filter(p=>p.id!==item.id))}><X size={16} aria-hidden/></Button>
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
                <Input type="file" multiple aria-label="사진 추가" disabled={locked}
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    onChange={handleSelection}/>
            </label>}
        </div>
        {review?.selectionError && <>
            <p role="alert">{review.selectionError}</p>
            <Button variant="neutral" type="button" disabled={locked} onClick={()=>review.setSelectionError('')}>
                {total ? copy.cancelPhoto : copy.skipPhoto}
            </Button>
        </>}
        {error && <p role="alert">{error}</p>}
        {preview && <PhotoPreview initialCover={preview.cover} reopen={preview.reopen} photos={preview.items} initial={preview.initial} editing={preview.editing} notice={preview.notice}
            close={handleClose} confirm={handleConfirm}/>}
        {uploading && <SaveProgress message="사진 처리 중"/>}
        {current && <Gallery photos={photos} initial={photos.indexOf(current)} url={imageUrl} close={()=>setId(undefined)}/>}
    </section>
}
