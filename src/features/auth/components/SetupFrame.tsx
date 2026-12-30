'use client'

import { Button, MenuItem, MenuList } from '@/components/ui'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { useState } from 'react'
import { BottomSheet } from '@/components/ui/BottomSheet'
import { ChevronLeft, Ellipsis, LogOut } from 'lucide-react'
import { useFormStatus } from 'react-dom'

import { BrandMark } from '@/components/BrandMark'
import { signOut } from '@/features/auth/actions'
import { StartDuri, StartScene } from './LoginPanel/StartScene'
import type { SetupFrameProps } from './types/setupFrame.types'
import styles from './Setup.module.scss'

const Exit = ({busy,menu}: Pick<SetupFrameProps, 'busy'> & {menu?:boolean}) => {
    const {pending} = useFormStatus()
    if (menu) return <MenuList>
        <MenuItem type="submit" icon={<LogOut aria-hidden/>} label={pending?'로그아웃 중':'로그아웃'}
            showChevron={false} disabled={busy || pending} aria-busy={pending}/>
    </MenuList>
    return <Button type="submit" variant="ghost" className={styles.textButton} disabled={busy || pending}>
        {pending ? <Skeleton variant="action" label="로그아웃 중"/> : '로그아웃'}
    </Button>
}

const AccountMenu = ({busy,logout}: Pick<SetupFrameProps, 'busy' | 'logout'>) => {
    const [open,setOpen]=useState(false)
    return <>
        <Button variant="ghost" className={styles.more} aria-label="더보기" aria-haspopup="dialog"
            aria-expanded={open} disabled={busy} onClick={()=>setOpen(true)}>
            <Ellipsis size={22} aria-hidden/>
        </Button>
        {open && <BottomSheet title="더보기" close={()=>setOpen(false)}>
            <form action={logout}><Exit busy={busy} menu/></form>
        </BottomSheet>}
    </>
}

export const SetupFrame = ({children, pose, invitation, choosing, busy, back, logout = signOut}: SetupFrameProps) => (
    <main className={styles.page}>
        <div className={styles.header}>
            {back
                ? <Button variant="ghost" className={styles.back} disabled={busy} onClick={back} aria-label="뒤로">
                    <ChevronLeft size={22} aria-hidden/>
                </Button>
                : <span className={styles.logo}><BrandMark/>두리번</span>}
            {invitation && <AccountMenu busy={busy} logout={logout}/>}
        </div>
        <div className={styles.stage}>
            <div className={styles.scene}><StartScene pose={pose ?? 'hello'}/></div>
            <section className={styles.body} data-invite={invitation || undefined} data-choosing={choosing}>
                {pose && <StartDuri pose={pose}/>}
                {children}
                {!invitation && <form className={styles.exit} action={logout}><Exit busy={busy}/></form>}
            </section>
        </div>
    </main>
)
