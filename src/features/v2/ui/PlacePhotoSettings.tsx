import { FixedBottomCTA } from '@/components/ui/BottomCTA'
import { useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Place } from '../types'
import { Photos } from './Photos'
import { Sharing } from './social/Discover'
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
    const [sharing,setSharing]=useState(false)
    const [uploading,setUploading]=useState(false)
    const [selectionError,setSelectionError]=useState('')
    const [pending,setPending]=useState<PendingPhoto[]>([])
    const [draft,setDraft]=useState<Record<string,boolean>>({})
    const [cover,setCover]=useState<string>()
    const [original,setOriginal]=useState(place.photos)
    const [error,setError]=useState('')
    const [saving,setSaving]=useState(false)
    const savingRef=useRef(false)
    const locked=saving || uploading || session.busy
    const current=photoConsents(place.photos ?? [])
    const changes=Object.fromEntries(Object.entries(draft)
        .filter(([key,value])=>key in current && value!==current[key]))
    const dirty=!!pending.length || !!Object.keys(changes).length || !!cover
    const stale=consentChanged(original,place.photos) && !!Object.keys(draft).length
    const submit=async()=>{
        if (locked || savingRef.current || selectionError || stale) return
        if (!dirty) return close()
        savingRef.current=true
        setSaving(true)
        setError('')
        const updates={...changes}
        let version=place.version
        let photoId=cover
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
                if (item.cover) {
                    photoId=key
                    setCover(key)
                }
                setPending(pending.slice(index+1))
            }
            if (photoId || Object.keys(updates).length) {
                const result=await session.save('updatePlace',{id:place.id,version,
                    ...(photoId ? {photoId} : {}),photoConsents:updates})
                if (!result.ok) return setError(message(result))
            }
            close()
        } catch {
            setError(message(unavailable()))
        } finally {
            savingRef.current=false
            setSaving(false)
        }
    }
    return <BottomSheet pagePath={`/app/journal/place/${place.id}/photos`} title="장소 사진" back close={close} busy={locked}
        canDismiss={()=>!dirty || window.confirm('저장하지 않은 사진과 변경 사항을 버릴까요?')}>
        <Photos picker={picker} session={session} place={place} uploading={uploading || saving} setUploading={setUploading}
            review={{pending,setPending,draft,selectionError,setSelectionError,
                apply:update=>setDraft(old=>({...old,...update}))}}/>
        <Button variant="neutral" disabled={locked} onClick={()=>setSharing(true)}>
            발견 공개 범위<ChevronRight size={17} aria-hidden/>
        </Button>
        {stale && <>
            <p role="alert">다른 화면에서 사진 공개 설정이 바뀌었어요.</p>
            <Button variant="neutral" onClick={()=>{setDraft({});setOriginal(place.photos);setError('')}}>
                최신 설정 불러오기
            </Button>
        </>}
        {error && <p role="alert">{error}</p>}
        <FixedBottomCTA>
            <Button variant="primary" disabled={locked || !!selectionError || stale} onClick={submit}>
                {dirty?'변경 저장하기':'완료'}
            </Button>
        </FixedBottomCTA>
        {sharing && <Sharing session={session} close={()=>setSharing(false)} placeId={place.id}/>}
    </BottomSheet>
}
