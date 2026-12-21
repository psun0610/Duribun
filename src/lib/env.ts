type RequiredEnvKey =
    | 'NEXT_PUBLIC_SUPABASE_URL'
    | 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    | 'NEXT_PUBLIC_SITE_URL'
    | 'SUPABASE_SERVICE_ROLE_KEY'
    | 'CRON_SECRET'

export const getEnv = (name: RequiredEnvKey) => {
    const value = process.env[name]

    if (!value) {
        throw new Error(`Missing required environment variable: ${name}`)
    }

    return value
}


export const getSiteUrl = () => {
    const url = new URL(getEnv('NEXT_PUBLIC_SITE_URL'))
    if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Invalid site URL')
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) url.protocol = 'https:'
    return url.origin
}

export const allowEmailLogin = () =>
    process.env.NODE_ENV === 'development' ||
    (process.env.VERCEL_ENV !== 'production' && process.env.DURIBUN_TEST_EMAIL_LOGIN === 'true')
