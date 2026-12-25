export const LOGIN_PROVIDERS = [
    {
        iconSrc: '/auth/kakao.svg',
        label: '카카오로 계속하기',
        value: 'kakao',
    },
    {
        iconSrc: '/auth/naver.svg',
        label: '네이버로 계속하기',
        value: 'naver',
    },
    {
        iconSrc: '/auth/google.svg',
        label: 'Google로 계속하기',
        value: 'google',
    },
] as const

export const getLoginProviders = () => {
    if (process.env.VERCEL_ENV !== 'production') return LOGIN_PROVIDERS
    return LOGIN_PROVIDERS.filter(({ value }) =>
        value === 'kakao' ||
        (value === 'google' && process.env.DURIBUN_GOOGLE_LOGIN === 'true') ||
        (value === 'naver' && process.env.DURIBUN_NAVER_LOGIN === 'true')
    )
}

export const LOGIN_PANEL_COPY = {
    brand: '두리번',
    title: '둘이 가고 싶은 곳부터,\n함께 남긴 별점까지',
    description: '둘만 보는 장소 기록장을 시작해 보세요.',
    emailDividerLabel: '개발용 이메일 로그인',
    emailLabel: '이메일',
    emailPlaceholder: 'you@example.com',
    emailSubmitLabel: '메일로 링크 받기',
    emailSentMessage: '메일로 링크를 보냈어요. 메일함에서 눌러주세요.',
    authErrorMessage: '로그인이 취소됐거나 시간이 지났어요. 다시 로그인해 주세요.',
    accountHint: '처음이어도 같은 버튼으로 시작해요.',
} as const
