import { Button } from '@/components/ui/Button'
import { signOut } from '../actions'
import styles from './Setup.module.scss'

export const Retry = ({ href }: { href: string }) => (
    <main className={styles.setup}>
        <h1 role="alert">계정 정보를 불러오지 못했어요</h1>
        <a className={styles.primary} href={href}>다시 확인하기</a>
        <form action={signOut}><Button type="submit" variant="secondary">로그아웃</Button></form>
    </main>
)
