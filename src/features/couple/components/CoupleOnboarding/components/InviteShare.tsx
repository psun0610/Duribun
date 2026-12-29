import { useState } from 'react'
import { Link2, MessageCircle, Share2 } from 'lucide-react'
import { Button } from '@/components/ui'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { SkeletonImage } from '@/features/v2/ui/SkeletonImage'
import { inviteURL } from '@/features/couple/invitationLink'
import s from '../Invite.module.scss'

export function InviteShare({code,name,disabled}:{code:string;name:string;disabled:boolean}) {
    const [preview,show]=useState(false)
    const [feedback,setFeedback]=useState('')
    const [manual,setManual]=useState(false)
    const copy=async()=>{
        try{
            await navigator.clipboard.writeText(inviteURL(code))
            setFeedback('초대 링크를 복사했어요.')
        }catch{setManual(true);setFeedback('아래 링크를 길게 눌러 복사해 주세요.')}
    }
    const share=async()=>{
        if(!navigator.share) return copy()
        try{
            await navigator.share({title:'두리번 커플 초대',text:name+'님이 두리번에 초대했어요.',url:inviteURL(code)})
        }catch(error){
            if((error as Error)?.name!=='AbortError') setFeedback('공유할 수 없어요. 초대 링크를 복사해 주세요.')
        }
    }
    const status=<>
        {feedback && <p role="status">{feedback}</p>}
        {manual && <span className={s.manual}>{inviteURL(code)}</span>}
    </>
    return <>
        <Button variant="primary" size="lg" disabled={disabled} onClick={()=>{setFeedback('');show(true)}}>
            <MessageCircle size={18}/>카카오톡으로 초대
        </Button>
        <Button variant="secondary" size="lg" disabled={disabled} onClick={copy}><Link2 size={18}/>초대 링크 복사</Button>
        {!preview && status}
        {preview && <BottomSheet title="커플 초대장" close={()=>{show(false);setFeedback('');setManual(false)}}>
            <div className={s.letter}>
                <SkeletonImage alt="" src="/duri/letter.webp" unoptimized width={110} height={110}/>
                <strong>{name}님이 두리번에 초대했어요</strong><p>우리의 데이트를 함께 기록해요.</p>
            </div>
            {status}
            {typeof navigator.share==='function' && <Button disabled={disabled} onClick={share}>
                <Share2 size={18}/>공유할 앱 선택
            </Button>}
            <Button variant="secondary" disabled={disabled} onClick={copy}><Link2 size={18}/>초대 링크 복사</Button>
        </BottomSheet>}
    </>
}
