import heading from './ListHeading.module.scss'
import { PhotoAddButton } from './PhotoAddButton'
import { Button } from '@/components/ui/Button'
import { useState, useRef, useEffect, type ChangeEvent } from 'react'
import { LockKeyhole, UsersRound, X } from 'lucide-react'
import { photoUrl, type Place } from '../types'
import type { PendingPhoto, Session } from './types/ui.types'
import { copy } from './const/journal.const'
import { message } from './utils/journal.utils'
import { preparePhoto } from './utils/photo.utils'
import { readCaptureDate } from './utils/photoDate.utils'
import { SkeletonImage } from './SkeletonImage'
import { PendingThumbnail } from './PendingThumbnail'
import { PhotoPreview } from './PhotoPreview'
import { SaveProgress } from './SaveProgress'
import { type PhotoDraft, visibilityLabel, photoConsents } from './utils/photoVisibility.utils'
import { Gallery } from './Gallery'
import loadingStyle from './Skeleton.module.scss'
import s from './Memory.module.scss'

interface Props {
    picker?:React.RefObject<HTMLInputElement|null>
    addOnly?:boolean
    newVisit?:boolean
    session:Session
    place?:Place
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

export const Photos = ({picker,newVisit,session, place, review, uploading, setUploading, addOnly}: Props) => {
    const [id, setId] = useState<string>()
    const [error, setError] = useState('')
    const pending=review?.pending ?? []
    const photos = newVisit ? [] : place?.photos?.filter(photo => photo.mine) ?? []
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
                    if(!place)return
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
        if (!place || locked || !current?.mine || !window.confirm(copy.removePhoto)) return
        setError('')
        const response = await session.save('deletePhoto', { id:place.id, photoId:current.id })
        if (response.ok) {
            setId(undefined)
        }
        else setError(message(response))
    }

    return <section ref={field} className={s.photoField} data-revisit={newVisit||undefined} data-manager={addOnly||undefined}>
        <h3 className={heading.countTitle} aria-live="polite">{newVisit ? '사진 추가 (선택)' : addOnly ? '사진' : review ? '사진과 공개 설정' : '사진'}<small>{addOnly ? (place?.photos?.length??0)+pending.length+'장' : total+' / 10장'}</small></h3>
        <div className={s.uploads} aria-busy={uploading}>
            {!addOnly && photos.map((item,index)=><div key={item.id}>
                <Button variant="neutral" type="button" className={loadingStyle.preview} disabled={locked} onClick={()=>handlePreview(index)}>
                    <SkeletonImage src={imageUrl(item.path,true)} width={120} height={120} unoptimized alt={'내 사진 '+(index+1)}/>
                    {review && <span className={s.scope} aria-label={visibilityLabel(included[item.id])} role="img">
                        {included[item.id]?<UsersRound size={14}/>:<LockKeyhole size={13}/>}
                    </span>}
                </Button>
                <Button size="icon" variant="neutral" type="button" aria-label={'내 사진 '+(index+1)+' 삭제'} disabled={locked} onClick={()=>remove(item)}><X size={16} aria-hidden/></Button>
            </div>)}
            {!addOnly && review && pending.map((item,index)=><div key={item.id}>
                <Button variant="neutral" type="button" className={loadingStyle.preview} disabled={locked} onClick={()=>editPending(index)}>
                    <PendingThumbnail file={item.file} index={index}/>
                    <span className={s.scope} aria-label={visibilityLabel(item.included)} role="img">
                        {item.included?<UsersRound size={14}/>:<LockKeyhole size={13}/>}
                    </span>
                    {item.cover && <span className={s.localCover}>대표</span>}
                </Button>
                <Button size="icon" variant="neutral" type="button" aria-label={'새 사진 '+(index+1)+' 삭제'} disabled={locked}
                    onClick={()=>review.setPending(pending.filter(p=>p.id!==item.id))}><X size={16} aria-hidden/></Button>
            </div>)}
            {addOnly && remaining<=0 && <small>내 사진 10장까지 추가할 수 있어요</small>}
            {remaining>0 && <PhotoAddButton picker={picker} variant={addOnly?"action":"overlay"} disabled={locked} busy={uploading} onChange={handleSelection}/>}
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
