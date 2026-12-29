'use client'

import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/features/v2/ui/Skeleton'
import { ChevronLeft } from 'lucide-react'
import { useFormStatus } from 'react-dom'

import { BrandMark } from '@/components/BrandMark'
import { signOut } from '@/features/auth/actions'
import { StartDuri, StartScene } from './LoginPanel/StartScene'
import type { SetupFrameProps } from './types/setupFrame.types'
import styles from './Setup.module.scss'

const Exit = ({busy}: Pick<SetupFrameProps, 'busy'>) => {
    const {pending} = useFormStatus()
    return <Button type="submit" variant="ghost" className={styles.textButton} disabled={busy || pending}>
        {pending ? <Skeleton variant="action" label="로그아웃 중"/> : '로그아웃'}
    </Button>
}

export const SetupFrame = ({children, pose, choosing, busy, back, logout = signOut}: SetupFrameProps) => (
    <main className={styles.page}>
        <div className={styles.header}>
            {back
                ? <Button variant="ghost" className={styles.back} disabled={busy} onClick={back} aria-label="뒤로">
                    <ChevronLeft size={22} aria-hidden/>
                </Button>
                : <span className={styles.logo}><BrandMark/>두리번</span>}
        </div>
        <div className={styles.stage}>
            <div className={styles.scene}><StartScene pose={pose ?? 'hello'}/></div>
            <section className={styles.body} data-choosing={choosing}>
                {pose && <StartDuri pose={pose}/>}
                {children}
                <form className={styles.exit} action={logout}><Exit busy={busy}/></form>
            </section>
        </div>
    </main>
)
