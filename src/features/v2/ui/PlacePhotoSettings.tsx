import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { coverFirst } from './utils/coverFirst'
import { PhotoStrip, OrderButtons } from './PhotoStrip'
import { SkeletonImage } from './SkeletonImage'
import { movePhoto } from './utils/photoOrder'
import { photoUrl } from '../types'
import { Checkbox } from '@/components/ui/Field'
import s from './PhotoOrderEditor.module.scss'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Place } from '../types'
import { Photos } from './Photos'
import type { PendingPhoto, Session } from './types/ui.types'
import { message, unavailable } from './utils/journal.utils'
import { consentChanged, photoConsents } from './utils/photoVisibility.utils'

interface Props {
    picker?:React.RefObject<HTMLInputElement|null>
    place: Place
    session: Session
    close: () => void
}

// Uses the same local preview as the review writer. The independent save
// updates only owned photos, with no changes to reviews, tags or ratings.
export function PlacePhotoSettings({place,session,close,picker}: Props) {
    const [uploading,setUploading]=useState(false)
    const [selectionError,setSelectionError]=useState('')
    const [pending,setPending]=useState<PendingPhoto[]>([])
    const [draft,setDraft]=useState<Record<string,boolean>>({})
    const [sequence,setSequence]=useState<string[]>([])
    const [selected,select]=useState<string>()
    const [sources,setSources]=useState<Record<string,string>>({})
    const local=useRef(new Map<File,string>())
    useEffect(()=>{
        const urls=local.current
        return ()=>{urls.forEach(url=>URL.revokeObjectURL(url));urls.clear()}
    },[])
    function updatePending(items:PendingPhoto[]){
        for(const [file,url] of local.current){
            if(!items.some(p=>p.file===file)){URL.revokeObjectURL(url);local.current.delete(file)}
        }
        setSources(Object.fromEntries(items.map(p=>{
            const url=local.current.get(p.file)??URL.createObjectURL(p.file)
            local.current.set(p.file,url)
            return [p.id,url]
        })))
        setPending(items)
    }
    const url=session.api.photo??photoUrl
    const saved=coverFirst(place.photos??[],place.photos?.find(p=>p.path===place.thumbnail)?.id)
    const items=[
        ...saved.map(p=>({id:p.id,mine:p.mine,src:url(p.path),thumb:url(p.path,true),included:draft[p.id]??!!p.shareIncluded})),
        ...pending.map(p=>({id:p.id,mine:true,src:sources[p.id],thumb:sources[p.id],included:p.included})),
    ]
    const ids=items.map(p=>p.id)
    const order=[...sequence.filter(id=>ids.includes(id)),...ids.filter(id=>!sequence.includes(id))]
    const ordered=order.map(id=>items.find(p=>p.id===id)!)
    const index=Math.max(0,order.indexOf(selected??''))
    const currentPhoto=ordered[index]
    const move=(from:number,to:number)=>{
        select(order[from])
        setSequence(movePhoto(order,from,to))
    }
    const [original,setOriginal]=useState(place.photos)
    const [error,setError]=useState('')
    const [saving,setSaving]=useState(false)
    const savingRef=useRef(false)
    const locked=saving || uploading || session.busy
    const current=photoConsents(place.photos ?? [])
    const changes=Object.fromEntries(Object.entries(draft)
        .filter(([key,value])=>key in current && value!==current[key]))
    const dirty=!!pending.length || !!Object.keys(changes).length || order.some((id,i)=>id!==ids[i])
    const stale=consentChanged(original,place.photos) && !!Object.keys(draft).length
    const submit=async()=>{
        if (locked || savingRef.current || selectionError || stale) return
        if (!dirty) return close()
        savingRef.current=true
        setSaving(true)
        setError('')
        const updates={...changes}
        let version=place.version
        const nextOrder=[...order]
        try {
            for (const [index,item] of pending.entries()) {
                const saved=await session.save('upload',{id:place.id,capturedOn:item.capturedOn},item.file)
                if (!saved.ok || !saved.photoId) return setError(message(saved.ok ? unavailable() : saved))
                const key=saved.photoId
                // An upload advances the visit revision once. Concurrent
                // changes therefore conflict instead of silently granting access.
                version++
                if (item.included) {
                    updates[key]=true
                    setDraft(old=>({...old,[key]:true}))
                }
                nextOrder[nextOrder.indexOf(item.id)]=key
                setSequence(nextOrder.slice())
                if(item.id===selected)select(key)
                updatePending(pending.slice(index+1))
            }
            if (Object.keys(updates).length) {
                const result=await session.save('updatePlace',{id:place.id,version,
                    photoConsents:updates})
                if (!result.ok) return setError(message(result))
                version++
            }
            if(nextOrder.length>1 && order.some((id,i)=>id!==ids[i])){
                const result=await session.save('orderPhotos',{id:place.id,version,photoIds:nextOrder})
                if(!result.ok)return setError(message(result))
            }
            close()
        } catch {
            setError(message(unavailable()))
        } finally {
            savingRef.current=false
            setSaving(false)
        }
    }
    return <BottomSheet pagePath={`/app/journal/place/${place.id}/photos`} title="사진 추가 및 관리" className={s.sheet} back close={close} busy={locked}
        canDismiss={()=>!dirty || window.confirm('저장하지 않은 사진과 변경 사항을 버릴까요?')}>
        {currentPhoto?.src && <>
            <div className={s.preview}>
                <SkeletonImage src={currentPhoto.src} fill unoptimized alt={'선택한 사진 '+(index+1)}/>
            </div>
            <div className={s.toolbar}>
                <strong aria-live="polite">{index+1} / {order.length}{index===0?'　대표 사진':''}</strong>
                {order.length>1 && <OrderButtons index={index} count={order.length} move={move} disabled={locked}/>}
            </div>
            {ordered.every(p=>p.src) && <PhotoStrip items={ordered} index={index} cover={order[0]} disabled={locked}
                select={i=>select(order[i])} move={move}/>}
            {currentPhoto.mine ? <div className={s.toolbar}>
                <label><Checkbox checked={currentPhoto.included} disabled={locked} onChange={e=>{
                    const included=e.target.checked
                    if(pending.some(p=>p.id===currentPhoto.id))
                        setPending(pending.map(p=>p.id===currentPhoto.id?{...p,included}:p))
                    else setDraft({...draft,[currentPhoto.id]:included})
                }}/>공유에 포함</label>
                <Button variant="ghost" disabled={locked} onClick={async()=>{
                    const photoId=currentPhoto.id
                    if(pending.some(p=>p.id===photoId))updatePending(pending.filter(p=>p.id!==photoId))
                    else if(window.confirm('이 사진을 삭제할까요?')){
                        const result=await session.save('deletePhoto',{id:place.id,photoId})
                        if(!result.ok)setError(message(result))
                    }
                }}>삭제</Button>
            </div> : <small>상대가 올린 사진은 상대만 공개 설정을 바꿀 수 있어요.</small>}
        </>}
        <Photos picker={picker} addOnly session={session} place={place} uploading={uploading || saving} setUploading={setUploading}
            review={{pending,setPending:items=>{updatePending(items);select(items.at(-1)?.id)},draft,selectionError,setSelectionError,
                apply:update=>setDraft(old=>({...old,...update}))}}/>
        {stale && <>
            <p role="alert">다른 화면에서 사진 공개 설정이 바뀌었어요.</p>
            <Button variant="neutral" onClick={()=>{setDraft({});setOriginal(place.photos);setError('')}}>
                최신 설정 불러오기
            </Button>
        </>}
        {error && <p role="alert">{error}</p>}
        <FixedBottomCTA className={s.save}>
            <Button variant="primary" disabled={locked || !!selectionError || stale} onClick={submit}>
                {dirty?'변경 저장하기':'완료'}
            </Button>
        </FixedBottomCTA>
    </BottomSheet>
}
