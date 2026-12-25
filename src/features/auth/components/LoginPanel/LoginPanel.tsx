import { Compass } from 'lucide-react'
import Image from 'next/image'

import { FieldMessage } from '@/components/ui'
import { allowEmailLogin } from '@/lib/env'
import { signInWithEmail, signInWithProvider } from '@/features/auth/actions'
import { StartScene } from './StartScene'
import { Submit } from './Submit'
import type { LoginPanelProps } from './types/loginPanel.types'
import { LOGIN_PANEL_COPY as copy, getLoginProviders } from './const/loginPanel.const'
import styles from './LoginPanel.module.scss'

export const LoginPanel = ({
    hasAuthError = false,
    hasEmailSent = false,
    next = '/app',
}: LoginPanelProps) => (
    <main className={styles.login}>
        <header className={styles.navBar}>
            <Compass aria-hidden />{copy.brand}
        </header>
        <div className={styles.stage}>
            <div className={styles.art}><StartScene /></div>
            <section className={styles.content} aria-labelledby="login-title">
                <h1 className={styles.title} id="login-title">{copy.title}</h1>
                <form action={signInWithProvider} className={styles.providerList}>
                    {hasAuthError && <p role="alert">{copy.authErrorMessage}</p>}
                    <input name="next" type="hidden" value={next} />
                    {getLoginProviders().map(provider => (
                        <Submit key={provider.value} name="provider" value={provider.value} disabled={provider.disabled}
                            className={[styles.providerButton, styles[provider.value]].join(' ')}>
                            <Image alt="" height="26" src={provider.iconSrc} width="26" />
                            {provider.label}
                            {provider.disabled && <strong>{copy.review}</strong>}
                        </Submit>
                    ))}
                </form>
                {allowEmailLogin() && (
                    <details open={hasEmailSent}>
                        <summary>{copy.emailDividerLabel}</summary>
                        <form action={signInWithEmail} className={styles.emailForm}>
                            <input name="next" type="hidden" value={next} />
                            <input aria-label={copy.emailLabel} name="email"
                                placeholder={copy.emailPlaceholder} required type="email" />
                            <Submit>{copy.emailSubmitLabel}</Submit>
                            {hasEmailSent && <FieldMessage>{copy.emailSentMessage}</FieldMessage>}
                        </form>
                    </details>
                )}
            </section>
        </div>
    </main>
)
