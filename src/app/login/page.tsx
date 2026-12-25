import { normalizeInternalRedirectPath } from '@/features/auth/routing'
import { LoginPanel } from '@/features/auth/components/LoginPanel'
import { emailMode } from '@/features/auth/components/LoginPanel/utils/email.utils'

interface LoginPageProps {
    searchParams: Promise<{
        authError?: string
        mode?: string
        next?: string
    }>
}

const LoginPage = async ({ searchParams }: LoginPageProps) => {
    const { authError, mode, next } = await searchParams
    return (
        <LoginPanel
            hasAuthError={authError === '1'}
            mode={emailMode(mode)}
            next={normalizeInternalRedirectPath(next, '/app')}
        />
    )
}

export default LoginPage
