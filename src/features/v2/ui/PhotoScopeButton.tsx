import { LockKeyhole, UsersRound, UserRound } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { BottomCTA } from '@/components/ui/BottomCTA'
import { RadioGroup } from '@/components/ui/Field/RadioGroup'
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
    const [draft,setDraft]=useState({photo,version,placeId,included:!!photo.shareIncluded})
    const [busy,setBusy]=useState(false)
    const [error,setError]=useState('')
    const save=async ()=>{
        if (busy || !draft.photo.mine || draft.included===!!draft.photo.shareIncluded) return
        if (locked || !photo.mine || photo.id!==draft.photo.id || version!==draft.version ||
            placeId!==draft.placeId || photo.shareIncluded!==draft.photo.shareIncluded) {
            setError('사진 상태가 바뀌었어요. 닫고 다시 확인해 주세요.')
            return
        }
        setBusy(true)
        setError('')
        try {
            const result=await session.save('updatePlace',{id:placeId,version,photoConsents:{[photo.id]:draft.included}})
            if (result.ok) close()
            else setError(message(result))
        } catch {
            setError('저장하지 못했어요. 다시 시도해 주세요.')
        } finally {
            setBusy(false)
        }
    }
    return <BottomSheet placement="bottom" title={draft.photo.mine?'후기를 공유할 때':'사진 공개 설정'}
        close={close} busy={busy}>
        {draft.photo.mine ? <>
            <RadioGroup label="사진 공개 범위" options={[visibilityLabel(false),visibilityLabel(true)]}
                value={Number(draft.included)} onChange={busy?undefined:index=>{
                    setError('')
                    setDraft({...draft,included:index===1})
                }}/>
            {error && <p role="alert">{error}</p>}
            <BottomCTA>
                <Button variant="primary" disabled={locked || busy || draft.included===!!draft.photo.shareIncluded}
                    isLoading={busy} onClick={save}>저장하기</Button>
            </BottomCTA>
        </> : <p>상대가 올린 사진은 상대만 공개 설정을 바꿀 수 있어요.</p>}
    </BottomSheet>
}
