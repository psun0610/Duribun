import { LockKeyhole, UsersRound, UserRound } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { PhotoPreview } from './PhotoPreview'
import { message } from './utils/journal.utils'
import { visibilityLabel } from './utils/photoVisibility.utils'
import s from './Memory.module.scss'

interface Props {
    photo:Photo
    placeId:string
    version:number
    session:Session
    locked:boolean
    url:(path:string,thumb?:boolean)=>string
}

export function PhotoScopeButton({photo,placeId,version,session,locked,url}:Props) {
    const [original,open]=useState<{photo:Photo;version:number}>()
    const close=()=>open(undefined)
    const Icon=!photo.mine ? UserRound : photo.shareIncluded ? UsersRound : LockKeyhole
    const label=photo.mine ? visibilityLabel(!!photo.shareIncluded)+' · 사진 공개 설정' : '상대 사진 공개 설정 안내'
    return <>
        <Button className={s.scopeButton} variant="custom" disabled={locked} aria-label={label}
            aria-haspopup="dialog" onClick={()=>open({photo,version})}>
            <Icon size={15} aria-hidden/>
        </Button>
        {original && createPortal(!original.photo.mine
            ? <BottomSheet title="사진 공개 설정" close={close}>
                <p>상대가 올린 사진은 상대만 공개 설정을 바꿀 수 있어요.</p>
            </BottomSheet>
            : <PhotoPreview editing initial={0} close={close} notice=""
                photos={[{id:original.photo.id,src:url(original.photo.path),included:!!original.photo.shareIncluded}]}
                confirm={async ([item])=>{
                    if (locked || !photo.mine || photo.id!==item.id || version!==original.version ||
                        photo.shareIncluded!==original.photo.shareIncluded)
                        return {saved:0,error:'사진 상태가 바뀌었어요. 닫고 다시 확인해 주세요.'}
                    if (item.included===!!photo.shareIncluded) return {saved:0}
                    try {
                        const result=await session.save('updatePlace',{id:placeId,version,
                            photoConsents:{[item.id]:item.included}})
                        return result.ok ? {saved:1} : {saved:0,error:message(result)}
                    } catch {
                        return {saved:0,error:'저장하지 못했어요. 다시 시도해 주세요.'}
                    }
                }}/>,document.body)}
    </>
}
