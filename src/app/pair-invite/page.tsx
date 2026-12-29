'use client'

import { useEffect, useState } from 'react'
import { keepInvite,clearInvite } from '@/features/couple/invitationLink'
import { Button } from '@/components/ui'
import { BrandMark } from '@/components/BrandMark'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import style from './page.module.scss'

export default function InvitationLanding(){
    const [value,setValue]=useState<string>()
    useEffect(()=>{
        const code=new URLSearchParams(location.hash.slice(1)).get('couple')??''
        const frame=requestAnimationFrame(()=>{
            clearInvite()
            if(keepInvite(code)) location.replace('/couple/connect')
            else setValue(/^[A-Z0-9]{6}$/.test(code)?code:'')
        })
        return ()=>cancelAnimationFrame(frame)
    },[])
    return <main className={style.invite}>
        <BrandMark/>
        {value===undefined ? <Skeleton variant="action"/>: <>
            <h1>{value?'커플 코드':'초대장을 열 수 없어요'}</h1>
            <p>{value?'두리번에서 받은 코드 입력하기를 선택해 주세요.':'연인에게 새 초대장을 요청해 주세요.'}</p>
            {value && <strong>{value}</strong>}
            <Button onClick={()=>location.replace('/couple/connect')}>두리번으로</Button>
        </>}
    </main>
}
