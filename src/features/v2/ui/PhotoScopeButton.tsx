import { LockKeyhole, UsersRound, UserRound } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { PhotoPreview } from './PhotoPreview'
import { photoUrl } from '../types'
import { message } from './utils/journal.utils'
import { visibilityLabel } from './utils/photoVisibility.utils'
import s from './Memory.module.scss'

interface Props {
    photo:Photo
    placeId:string
    version:number
    session:Session
    locked:boolean
}

export function PhotoScopeButton({photo,placeId,version,session,locked}:Props) {
    const [visible,open]=useState(false)
    const Icon=!photo.mine ? UserRound : photo.shareIncluded ? UsersRound : LockKeyhole
    const label=photo.mine ? visibilityLabel(!!photo.shareIncluded)+' · 사진 공개 설정' : '상대 사진 공개 설정 안내'
    return <>
        <Button className={s.scopeButton} variant="custom" disabled={locked} aria-label={label}
            aria-haspopup="dialog" onClick={event=>{
                event.currentTarget.focus({preventScroll:true})
                open(true)
            }}>
            <Icon size={15} aria-hidden/>
        </Button>
        {visible && createPortal(<PhotoScopeSheet photo={photo} placeId={placeId} version={version}
            session={session} locked={locked} close={()=>open(false)}/>,document.body)}
    </>
}

export function PhotoScopeSheet({photo,placeId,version,session,locked,close}:Props & {close:()=>void}) {
    const [draft]=useState({photo,version,placeId})
    const url=session.api.photo??photoUrl
    if(!draft.photo.mine)return <BottomSheet placement="bottom" title="사진 공개 설정" close={close}>
        <p>상대가 올린 사진은 상대만 공개 설정을 바꿀 수 있어요.</p>
    </BottomSheet>
    return <PhotoPreview initial={0} notice="" editing close={close}
        photos={[{id:photo.id,src:url(draft.photo.path),included:!!draft.photo.shareIncluded}]}
        confirm={async ([item])=>{
            if(locked || !photo.mine || photo.id!==draft.photo.id || version!==draft.version ||
                placeId!==draft.placeId || photo.shareIncluded!==draft.photo.shareIncluded)
                return {saved:0,error:'사진 상태가 바뀌었어요. 닫고 다시 확인해 주세요.'}
            if(item.included===!!photo.shareIncluded) return {saved:0}
            const result=await session.save('updatePlace',{id:placeId,version,photoConsents:{[photo.id]:item.included}})
            return result.ok ? {saved:1} : {saved:0,error:message(result)}
        }}/>
}
