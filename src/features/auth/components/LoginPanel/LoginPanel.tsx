import { Input } from '@/components/ui/Field'
import { Mail } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { BrandMark } from '@/components/BrandMark'
import { signInWithProvider } from '@/features/auth/actions'
import { EmailPanel } from './EmailPanel'
import { StartScene } from './StartScene'
import { Submit } from './Submit'
import type { LoginPanelProps } from './types/loginPanel.types'
import { LOGIN_PANEL_COPY as copy, getLoginProviders } from './const/loginPanel.const'
import { loginPath } from './utils/email.utils'
import styles from './LoginPanel.module.scss'

export const LoginPanel = ({ hasAuthError = false, mode, next = '/app' }: LoginPanelProps) => {
    if (mode) {
        return (
            <EmailPanel key={mode} mode={mode} next={next}
                deliveryLimited={process.env.VERCEL_ENV === 'production'}
                initialError={hasAuthError ? copy.authErrorMessage : undefined} />
        )
    }
    return (
        <main className={styles.login}>
            <header className={styles.navBar}>
                <BrandMark />{copy.brand}
            </header>
            <div className={styles.stage}>
                <div className={styles.art}><StartScene /></div>
                <section className={styles.content} aria-labelledby="login-title">
                    <h1 className={styles.title} id="login-title">{copy.title}</h1>
                    <form action={signInWithProvider} className={styles.providerList}>
                        {hasAuthError && <p role="alert">{copy.authErrorMessage}</p>}
                        <Input name="next" type="hidden" value={next} />
                        {getLoginProviders().map(provider => (
                            <Submit key={provider.value} name="provider" value={provider.value} disabled={provider.disabled}
                                className={[styles.providerButton, styles[provider.value]].join(' ')}>
                                <span className={styles.mark} aria-hidden><Image unoptimized alt="" height="48" src={provider.iconSrc} width="48" /></span>
                                <span>{provider.label}</span>
                                {provider.disabled && <strong>{copy.review}</strong>}
                            </Submit>
                        ))}
                        <Link href={loginPath(next, 'email')} className={styles.emailLink}>
                            <Mail size={19} aria-hidden />{copy.email}
                        </Link>
                    </form>
                    <Link className={styles.privacy} href="/privacy">개인정보 처리방침</Link>
                </section>
            </div>
        </main>
    )
}
