import { Check, Images, Image as Picture, LockKeyhole, Trash2, UsersRound, UserRound } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useState } from 'react'
import { ConfirmSheet, MenuItem, MenuList, MoreButton } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import type { Photo } from '../types'
import type { Session } from './types/ui.types'
import { PhotoScopeSheet } from './PhotoScopeButton'
import { message } from './utils/journal.utils'
import { visibilityLabel } from './utils/photoVisibility.utils'

export interface PhotoActions {
    manage?:()=>void
    session:Session
    placeId:string
    version:number
    thumbnail:string|null
    locked:boolean
    visited:boolean
    photo:Photo
    multiple:boolean
    fromDay:boolean
}

export function PhotoMenu({actions}:{actions:PhotoActions}) {
    const {session,placeId,version,thumbnail,locked,visited,photo,multiple,fromDay}=actions
    const [menu,open]=useState<{view:'menu'|'scope'|'delete';version:number}>()
    const [busy,setBusy]=useState(false)
    const [error,setError]=useState('')
    const selected=photo.path===thumbnail || (!thumbnail && photo.cover)
    const close=()=>{open(undefined);setError('')}
    const change=async (action:'setCover'|'deletePhoto')=>{
        if (busy || locked || !menu) return
        if (action==='deletePhoto' ? !photo.mine : selected || !multiple) return
        if (version!==menu.version) {
            setError('사진 상태가 바뀌었어요. 닫고 다시 확인해 주세요.')
            return
        }
        setBusy(true)
        setError('')
        try {
            const result=await session.save(action,{id:placeId,photoId:photo.id,...(action==='setCover'?{version}:{})})
            if (result.ok) close()
            else setError(message(result))
        } catch {
            setError('요청을 완료하지 못했어요. 다시 시도해 주세요.')
        } finally {
            setBusy(false)
        }
    }
    const ScopeIcon=!photo.mine?UserRound:photo.shareIncluded?UsersRound:LockKeyhole
    if (!multiple && !visited && !photo.mine) return null
    return <>
        <MoreButton aria-label="사진 더보기" aria-expanded={!!menu} aria-haspopup="dialog" disabled={locked}
            onClick={event=>{
                event.currentTarget.focus({preventScroll:true})
                open({view:'menu',version})
            }}/>
        {menu && createPortal(menu.view==='scope'
            ? <PhotoScopeSheet photo={photo} placeId={placeId} version={version} session={session} locked={locked} close={close}/>
            : menu.view==='delete'
            ? <ConfirmSheet title="이 사진을 삭제할까요?" description="삭제한 사진은 복구할 수 없어요."
                confirmLabel="삭제하기" close={close} busy={busy||locked} error={error} onConfirm={()=>change('deletePhoto')}/>
            : <BottomSheet title="사진 관리" placement="bottom" close={close} busy={busy}>
                <MenuList>
                    {multiple && <MenuItem icon={selected?<Check aria-hidden/>:<Picture aria-hidden/>}
                        label={(fromDay?'장소 ':'')+(selected?'대표 사진':'대표 사진으로 설정')} showChevron={false}
                        disabled={!!selected || busy || locked} onClick={()=>change('setCover')}/>}
                    {visited && <MenuItem icon={<ScopeIcon aria-hidden/>} label="사진 공개 범위" disabled={busy||locked}
                        onClick={()=>{setError('');open({...menu,view:'scope'})}}>
                        {photo.mine && <small>{visibilityLabel(!!photo.shareIncluded)}</small>}
                    </MenuItem>}
                    {actions.manage && <MenuItem icon={<Images aria-hidden/>} label="사진 관리" disabled={busy||locked}
                        onClick={()=>{close();actions.manage?.()}}/>}
                    {photo.mine && <MenuItem data-danger="true" icon={<Trash2 aria-hidden/>} label="사진 삭제"
                        showChevron={false} disabled={busy||locked} onClick={()=>{setError('');open({...menu,view:'delete'})}}/>}
                </MenuList>
                {error && <p role="alert">{error}</p>}
            </BottomSheet>,document.body)}
    </>
}
