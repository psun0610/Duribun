import { BookOpen, CalendarHeart, Heart, MapPin, PenLine } from 'lucide-react'

export const PUSH_GROUPS = [
    {title:'기본 알림', options:[
        [1, '둘 다 픽', Heart, '내가 픽한 곳을 상대도 골랐을 때'],
        [2, '상대의 첫 후기', PenLine, '상대가 먼저 후기를 남겼을 때'],
        [3, '둘이 쓴 후기', BookOpen, '둘 다 후기를 남겨 서로 볼 수 있을 때'],
    ]},
    {title:'저녁 7시 알림', options:[
        [5, '새 장소 모아보기', MapPin, '상대가 담은 곳 중 아직 안 본 후보'],
        [6, '기념일', CalendarHeart, '첫 100일과 매년 기념일 전날'],
    ]},
] as const

export const ALL_PUSH_KINDS = PUSH_GROUPS.flatMap(group => group.options.map(([id]) => id))

export const PUSH_COPY = {
    settings:'알림',
    master:'전체 알림',
    webRetained:'앱에 연결하지 못했어요. 기존 알림은 그대로 받아요.',
    androidRetry:'앱 알림을 연결하지 못했어요. 기기 설정에서 두리번 알림을 허용한 뒤 다시 시도해 주세요.',
    androidPending:'알림을 허용해 주세요.',
    importance:'연결 끊기 신청과 취소는 밤에도 바로 알려드려요.',
    off:'알림을 모두 끄면 연결 끊기 소식도 받지 않아요.',
    blocked:'기기 알림이 꺼져 있어요',
    unavailable:'이 기기에서는 알림을 받을 수 없어요. 최신 Chrome에서 열어 주세요.',
    dismissed:'알림을 허용하지 않았어요',
    saveError:'알림 설정을 저장하지 못했어요. 다시 시도해 주세요.',
    loadError:'알림 설정을 불러오지 못했어요.',
    expired:'이 소식은 더 이상 볼 수 없어요.',
    retry:'알림을 열지 못했어요. 다시 시도해 주세요.',
    newActivity:'미확인',
    newPicks:'새 후보',
    pending:'내가 후기를 남길 곳',
    opened:'아직 안 본 후기',
    caughtUp:'후기를 모두 확인했어요',
    reviewError:'후기 목록을 불러오지 못했어요.',
}
