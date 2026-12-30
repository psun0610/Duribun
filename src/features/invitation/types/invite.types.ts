export type Invitation = { kind:'couple'; name:string; code:string } | { kind:'friend'; code:string }

export interface KakaoInviteButtonProps {
    invitation: Invitation
    disabled?: boolean
    notify: (message:string)=>void
}

type InviteLink = { webUrl:string; mobileWebUrl:string }

export interface KakaoShareSDK {
    isInitialized:()=>boolean
    init:(key:string)=>void
    Share:{
        sendDefault:(payload:{
            objectType:'feed'
            content:{
                title:string
                description:string
                imageUrl:string
                imageWidth:number
                imageHeight:number
                link:InviteLink
            }
            buttons:{title:string;link:InviteLink}[]
        })=>void | Promise<void>
    }
}

export interface InviteCodeProps {
    code:string
    label:string
    disabled:boolean
    notify:(message:string)=>void
}

export interface InviteActionsProps extends KakaoInviteButtonProps {
    cancel?:()=>void
}
