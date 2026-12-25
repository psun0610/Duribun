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
    const siteUrl = getEnv('NEXT_PUBLIC_SITE_URL').replace(/\/$/, '')
    return siteUrl === 'http://duribun.vercel.app'
        ? 'https://duribun.vercel.app'
        : siteUrl
}
