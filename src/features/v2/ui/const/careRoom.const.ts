export const WEEKLY_TREATS = [
    ['월', 'chicken', '치킨'], ['화', 'pizza', '피자'], ['수', 'burger', '햄버거'],
    ['목', 'donut', '도넛'], ['금', 'bbq', '바비큐'], ['토', 'cake', '케이크'], ['일', 'ice', '아이스크림'],
] as const

export const CARE_LABELS = {
    cookie: '쿠키 주기', milk: '우유 주기', pet: '쓰다듬기',
    sleep: '재우기', wake: '깨우기', play: '공놀이', catch: '공놀이 10콤보',
} as const

export const TRIAL_SNACK_COPY = {
    title:'오늘의 특별 간식',
    ad:'광고', action:'광고 보고 주기',
    test:'테스트', done:'완료',
    rules:'테스트용 특별 간식은 경험치에 반영되지 않아요.',
    offer:'테스트 광고를 끝까지 보면 간식을 바로 줘요.',
    limit:'이 기기에서 하루 한 번만 줄 수 있어요.',
    reward:'실제 경험치는 오르지 않아요.',
    earned:'오늘의 특별 간식을 줬어요.',
    start:'테스트 광고 보기', later:'나중에',
    pending:'광고를 여는 중이에요.', stop:'취소',
    cancelled:'광고를 끝까지 보지 않아 간식을 주지 않았어요.',
    error:'광고를 재생하지 못했어요. 다시 시도해 주세요.',
    unavailable:'지금은 볼 수 있는 광고가 없어요. 잠시 후 다시 시도해 주세요.',
    storage:'이 기기에 간식 기록을 저장할 수 없어요. 저장 공간과 설정을 확인해 주세요.',
    expired:'날짜가 바뀌었어요. 오늘의 간식을 다시 확인해 주세요.',
    retry:'다시 시도하기',
} as const
