const profileEndpoint = 'https://openapi.naver.com/v1/nid/me'

const reply = (data: Record<string, string>, status: number) =>
    Response.json(data, {
        status,
        headers: {
            'Cache-Control': 'private, no-store',
            ...(status === 401 ? { 'WWW-Authenticate': 'Bearer' } : {}),
        },
    })

const unauthorized = () => reply({ error: 'invalid_token' }, 401)
const unavailable = () => reply({ error: 'userinfo_unavailable' }, 502)

export async function GET(request: Request) {
    const authorization = request.headers.get('authorization')
    if (!authorization || !/^Bearer [A-Za-z0-9._~+/-]+=*$/i.test(authorization)) {
        return unauthorized()
    }

    try {
        const result = await fetch(profileEndpoint, {
            headers: { Authorization: authorization },
            redirect: 'error',
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
        })
        if (result.status === 401 || result.status === 403) return unauthorized()
        if (!result.ok) return unavailable()

        const payload = await result.json()
        const profile = payload?.response
        if (payload?.resultcode !== '00' || typeof profile?.id !== 'string' || !profile.id.trim()) {
            return unavailable()
        }

        const claims: Record<string, string> = { sub: profile.id }
        if (typeof profile.nickname === 'string' && profile.nickname.trim()) {
            claims.name = profile.nickname.trim()
        }
        if (typeof profile.profile_image === 'string' && URL.canParse(profile.profile_image)) {
            const picture = new URL(profile.profile_image)
            if (picture.protocol === 'https:' && !picture.username && !picture.password) {
                claims.picture = picture.href
            }
        }
        return reply(claims, 200)
    } catch {
        return unavailable()
    }
}
