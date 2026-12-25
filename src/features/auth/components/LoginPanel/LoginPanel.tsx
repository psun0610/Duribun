import Image from 'next/image'
import { Compass } from 'lucide-react'

import { FieldMessage } from '@/components/ui'
import { allowEmailLogin } from '@/lib/env'
import { signInWithEmail, signInWithProvider } from '@/features/auth/actions'
import { Album } from './Album'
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
        <div className={styles.navBar}>
            <Compass aria-hidden />{copy.brand}
        </div>
        <section className={styles.content} aria-labelledby="login-title">
            <h1 className={styles.title} id="login-title">{copy.title}</h1>
            <p className={styles.description}>{copy.description}</p>
            <Album />
            <form action={signInWithProvider} className={styles.providerList}>
                <input name="next" type="hidden" value={next} />
                {getLoginProviders().map(provider => (
                    <Submit key={provider.value} name="provider" value={provider.value}
                        className={[styles.providerButton, styles[provider.value]].join(' ')}>
                        <span className={styles.providerIcon}>
                            <Image alt="" height="22" src={provider.iconSrc} width="22" />
                        </span>
                        {provider.label}
                    </Submit>
                ))}
            </form>
            {hasAuthError && <p role="alert">{copy.authErrorMessage}</p>}
            {allowEmailLogin() && (
                <details open={hasEmailSent}>
                    <summary className={styles.divider}>
                        <span>{copy.emailDividerLabel}</span>
                    </summary>
                    <form action={signInWithEmail} className={styles.emailForm}>
                        <input name="next" type="hidden" value={next} />
                        <input
                            aria-label={copy.emailLabel}
                            className={styles.emailInput}
                            name="email"
                            placeholder={copy.emailPlaceholder}
                            required
                            type="email"
                        />
                        <Submit className={styles.emailButton}>{copy.emailSubmitLabel}</Submit>
                        {hasEmailSent && <FieldMessage>{copy.emailSentMessage}</FieldMessage>}
                    </form>
                </details>
            )}
            <p className={styles.accountHint}>{copy.accountHint}</p>
        </section>
    </main>
)
