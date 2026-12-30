import { inviteURL } from '@/features/couple/invitationLink'
import type { Invitation, KakaoShareSDK } from '../types/invite.types'

export function invitationData(invitation:Invitation) {
    if (invitation.kind==='couple') return {
        title:'두리번 커플 초대',
        text:invitation.name+'님이 두리번에 초대했어요. 우리의 데이트를 함께 기록해요.',
        url:inviteURL(invitation.code),
    }
    return {
        title:'두리번 친구 초대',
        text:'두리번에서 친구 커플이 돼요. 서로 추천하는 장소를 함께 나눠요.',
        url:new URL('/app/friends?friendInvite='+encodeURIComponent(invitation.code),location.origin).href,
    }
}

// Launch the share UI during the click, before browser user activation expires.
export async function shareInvite(invitation:Invitation,key:string|undefined,sdk?:KakaoShareSDK) {
    if (key && sdk) {
        const data=invitationData(invitation)
        try {
            // Kakao installs Share only after init() has completed.
            if (!sdk.isInitialized()) sdk.init(key)
            const link={webUrl:data.url,mobileWebUrl:data.url}
            const couple=invitation.kind==='couple'
            await sdk.Share.sendDefault({
                objectType:'feed',
                content:{
                    title:couple?invitation.name+'님이 보낸 커플 초대장':'두리번 친구 초대장',
                    description:couple
                        ?'처음 간 맛집부터 자주 걷는 골목까지, 우리 둘만의 데이트 기록을 시작해요.'
                        :'우리 커플이 아끼는 맛집과 데이트 코스를 서로 나눠요.',
                    imageUrl:new URL('/invites/'+invitation.kind+'.png',location.origin).href,
                    imageWidth:800,
                    imageHeight:600,
                    link,
                },
                buttons:[{title:'초대장 열기',link}],
            })
            return ''
        } catch (error) {
            if ((error as Error)?.name==='AbortError') return ''
        }
    }
    return shareOnDevice(invitation,true)
}

export async function shareOnDevice(invitation:Invitation,kakao=false) {
    const data=invitationData(invitation)
    if (navigator.share) {
        try {
            await navigator.share(data)
            return ''
        } catch (error) {
            if ((error as Error)?.name==='AbortError') return ''
        }
    }
    try {
        await navigator.clipboard.writeText(data.url)
        return kakao?'초대 링크를 복사했어요. 카카오톡 대화방에 붙여넣어 주세요.':'초대 링크를 복사했어요.'
    } catch {
        return '공유창을 열 수 없어요. 초대 코드를 복사해 보내 주세요.'
    }
}
