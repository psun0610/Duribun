import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { createServerClient } from '@supabase/ssr'
import { getEnv, getSiteUrl } from '@/lib/env'

const recoveryName = 'duribun-recovery'
const ttl = 15 * 60

// Keep both PKCE verifier and session outside the normal app cookie namespace.
// Bind each chunk to its name and expiry, so copying a social session or
// changing the verifier's redirect type cannot authorize a password change.
const signature = (name: string, payload: string) =>
    createHmac('sha256', getEnv('SUPABASE_SERVICE_ROLE_KEY'))
        .update('duribun/recovery/v1:' + name + ':' + payload)
        .digest('base64url')

export const createRecoveryClient = async () => {
    const jar = await cookies()
    const secure = getSiteUrl().startsWith('https://')
    return createServerClient(getEnv('NEXT_PUBLIC_SUPABASE_URL'), getEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'), {
        cookieOptions: { name: recoveryName },
        cookies: {
            getAll: () => jar.getAll().flatMap(({ name, value }) => {
                if (!name.startsWith(recoveryName)) return []
                const split = value.indexOf('.')
                const body = value.slice(split + 1)
                const expires = Number(body.split('.', 1)[0])
                if (!Number.isFinite(expires) || expires <= Date.now()) return []
                const actual = Buffer.from(value.slice(0, split))
                const expected = Buffer.from(signature(name, body))
                if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return []
                return [{ name, value: body.slice(body.indexOf('.') + 1) }]
            }),
            setAll: changes => {
                for (const { name, value, options } of changes) {
                    const body = (Date.now() + ttl * 1000) + '.' + value
                    jar.set(name, value ? signature(name, body) + '.' + body : '', {
                        ...options, secure, sameSite: 'lax', path: '/', httpOnly: true,
                        maxAge: value ? ttl : 0,
                    })
                }
            },
        },
    })
}
