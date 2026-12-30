'use client'

import Script from 'next/script'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'
import type { KakaoInviteButtonProps, KakaoShareSDK } from '../types/invite.types'
import { shareInvite } from '../utils/shareInvite'
import s from './KakaoInviteButton.module.scss'

const KEY=process.env.NEXT_PUBLIC_KAKAO_JS_KEY?.trim()

export function KakaoInviteButton({invitation,disabled,notify}:KakaoInviteButtonProps) {
    const [sharing,setSharing]=useState(false)
    const [loading,setLoading]=useState(Boolean(KEY))
    useEffect(()=>{
        if (!loading) return
        // Preserve user activation by waiting before the click, not inside it.
        const timeout=window.setTimeout(()=>setLoading(false),8000)
        return ()=>window.clearTimeout(timeout)
    },[loading])
    const send=async()=>{
        if (loading || sharing || disabled) return
        setSharing(true)
        notify('')
        try {
            const sdk=(window as Window & {Kakao?:KakaoShareSDK}).Kakao
            notify(await shareInvite(invitation,KEY,sdk))
        } finally {
            setSharing(false)
        }
    }
    return <>
        {KEY && <Script src="https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js"
            integrity="sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj"
            crossOrigin="anonymous" referrerPolicy="no-referrer"
            onReady={()=>setLoading(false)} onError={()=>setLoading(false)}/>}
        <Button className={s.kakao} variant="neutral" size="lg"
            disabled={disabled || loading || !invitation.code} aria-busy={loading || sharing} isLoading={sharing} onClick={send}>
            카카오톡으로 공유하기
        </Button>
    </>
}
