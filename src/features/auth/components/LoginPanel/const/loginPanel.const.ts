export const LOGIN_PROVIDERS = [
    {
        iconSrc: '/auth/kakao-login.svg',
        label: '카카오 로그인',
        value: 'kakao',
    },
    {
        iconSrc: '/auth/naver.svg',
        label: '네이버로 로그인',
        value: 'naver',
    },
    {
        iconSrc: '/auth/google.svg',
        label: 'Google로 로그인',
        value: 'google',
    },
] as const

export const getLoginProviders = () => {
    const production = process.env.VERCEL_ENV === 'production'
    return LOGIN_PROVIDERS
        .filter(({ value }) => value !== 'google' || !production || process.env.DURIBUN_GOOGLE_LOGIN === 'true')
        .map(provider => ({
            ...provider,
            disabled: provider.value === 'naver' && production && process.env.DURIBUN_NAVER_LOGIN !== 'true',
        }))
}

export const LOGIN_PANEL_COPY = {
    brand: '두리번',
    title: '둘만의 데이트 지도',
    review: '검수 중',
    email: '이메일 로그인 / 회원가입',
    authErrorMessage: '로그인이 취소됐거나 시간이 지났어요. 다시 로그인해 주세요.',
} as const
