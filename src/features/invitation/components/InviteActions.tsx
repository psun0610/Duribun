import { useState } from 'react'
import { Share } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import type { InviteActionsProps } from '../types/invite.types'
import { shareOnDevice } from '../utils/shareInvite'
import { KakaoInviteButton } from './KakaoInviteButton'
import styles from './InviteActions.module.scss'

export function InviteActions({invitation,disabled,notify,cancel}:InviteActionsProps) {
    const [sharing,setSharing]=useState(false)
    const share=async()=>{
        setSharing(true)
        notify('')
        try {
            notify(await shareOnDevice(invitation))
        } finally {
            setSharing(false)
        }
    }
    return <>
        <KakaoInviteButton invitation={invitation} disabled={disabled || sharing} notify={notify}/>
        <Button variant="neutral" size="lg" disabled={disabled || !invitation.code} isLoading={sharing}
            leftIcon={<Share size={18} aria-hidden/>} onClick={share}>다른 방법으로 공유</Button>
        {cancel && <Button variant="ghost" className={styles.cancel} disabled={disabled || sharing}
            onClick={cancel}>초대 취소</Button>}
    </>
}
