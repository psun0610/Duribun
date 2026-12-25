import { afterEach, expect, it, vi } from 'vitest'

import { getLoginProviders } from './loginPanel.const'

afterEach(() => {
    vi.unstubAllEnvs()
})

it('운영에서 네이버 검수 중에도 버튼을 표시하고 승인된 로그인만 활성화한다', () => {
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('DURIBUN_GOOGLE_LOGIN', undefined)
    vi.stubEnv('DURIBUN_NAVER_LOGIN', undefined)
    const providers = () => getLoginProviders().map(({ value, disabled }) => [value, disabled])
    expect(providers()).toEqual([['kakao', false], ['naver', true]])
    vi.stubEnv('DURIBUN_GOOGLE_LOGIN', 'true')
    expect(providers()).toEqual([['kakao', false], ['naver', true], ['google', false]])
    vi.stubEnv('DURIBUN_NAVER_LOGIN', 'true')
    expect(providers()).toEqual([['kakao', false], ['naver', false], ['google', false]])
    vi.stubEnv('DURIBUN_NAVER_LOGIN', 'false')
    expect(providers()[1]).toEqual(['naver', true])
})

it.each(['preview', 'development', undefined])('%s에서 기존 제공자의 테스트를 유지한다', env => {
    vi.stubEnv('VERCEL_ENV', env)
    expect(getLoginProviders().filter(item => !item.disabled).map(item => item.value))
        .toEqual(['kakao', 'naver', 'google'])
})
