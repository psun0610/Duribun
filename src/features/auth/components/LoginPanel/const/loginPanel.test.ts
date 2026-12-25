import { afterEach, expect, it, vi } from 'vitest'
import { getLoginProviders } from './loginPanel.const'

afterEach(() => {
    vi.unstubAllEnvs()
})

it('shows only configured providers on Vercel Production', () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('DURIBUN_GOOGLE_LOGIN', undefined)
    vi.stubEnv('DURIBUN_NAVER_LOGIN', undefined)
    const providers = () => getLoginProviders().map(provider => provider.value)
    expect(providers()).toEqual(['kakao'])
    vi.stubEnv('DURIBUN_GOOGLE_LOGIN', 'true')
    expect(providers()).toEqual(['kakao', 'google'])
    vi.stubEnv('DURIBUN_GOOGLE_LOGIN', 'false')
    vi.stubEnv('DURIBUN_NAVER_LOGIN', 'true')
    expect(providers()).toEqual(['kakao', 'naver'])
})

it.each(['preview', 'development', undefined])('keeps all providers in %s', env => {
    vi.stubEnv('VERCEL_ENV', env)
    expect(getLoginProviders().map(provider => provider.value)).toEqual(['kakao', 'naver', 'google'])
})
