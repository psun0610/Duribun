import type { Category, Filter } from '../../types'

export const categories: Record<Category | 'pending', string> = {
    restaurant: '음식점', cafe: '카페', activity: '액티비티', pending: '미분류',
}
export const categoryKeys: Category[] = ['restaurant','cafe','activity']
export const interests: [Filter, string][] = [
    ['all', '전체'], ['both', '둘 다'], ['partner', '상대만'], ['mine', '나만'],
]
export const errors: Record<string, string> = {
    invalid: '입력한 내용을 다시 확인해 주세요.',
    same_day: '같은 날 방문한 기록이 있어요. 다른 날짜를 선택해 주세요.',
    forbidden: '이 기록을 열 수 없어요. 목록에서 다시 확인해 주세요.',
    unauthorized: '다시 로그인해 주세요.',
    locked: '연결 상태가 바뀌었어요.',
    expired: '이미 취소 기한이 지났어요.',
    conflict: '먼저 저장된 변경이 있어요. 최신 내용을 확인하고 다시 선택해 주세요.',
    not_found: '목록이 바뀌었어요. 새로 확인한 뒤 다시 선택해 주세요.',
    has_data: '사진이나 평가가 있어 방문을 취소할 수 없어요.',
    photo_limit: '사진을 10장까지 추가했어요. 더 올리려면 기존 사진을 지워 주세요.',
    invalid_photo: '사진의 형식과 크기를 확인해 주세요.',
    missing_file: '사진을 다시 골라 주세요.',
    rate_limit: '잠시 뒤 다시 검색해 주세요.',
    unknown: '저장 결과를 아직 확인할 수 없어요. 같은 내용으로 다시 확인해 주세요.',
    unavailable: '연결 상태를 확인하고 다시 시도해 주세요.',
}
export const copy = {
    home: '홈', wish: '데이트 픽', discover:'발견', map: '지도', me: '마이',
    add: '장소 추가', candidate: '데이트 후보 추가', visited: '다녀온 곳 기록',
    profile: '내 프로필', disconnect: '연결 끊기', legacy: '방문 확인이 필요한 이전 기록',
    placePhoto: '장소 사진',
    visitDateTitle: '방문일 확인',
    usePhotoDate: '네, 이 날짜로 저장',
    keepDateUnknown: '날짜 미상 유지',
    removePhoto: '이 사진을 지울까요? 삭제하면 복구할 수 없어요.',
    cancelPhoto: '추가 취소',
    skipPhoto: '사진 없이 계속',
    review: '두 사람이 별점을 남기면 서로의 평가가 열려요.',
    busy: '저장 결과를 확인하고 있어요.',
    loading: '기록을 불러오고 있어요.',
    discard: '작성 중인 내용이 사라져요. 나갈까요?',
    expire: '신청 후 168시간이 지나기 전까지 둘 중 누구나 취소할 수 있어요. 이후에는 되돌릴 수 없어요.',
    scope: '커플 연결, 데이트 픽, 방문, 사진, 후기, 예전 친구 관계와 필터가 지워져요. 내 계정과 프로필은 남아요.',
    restore: '취소하면 데이트 픽, 방문, 사진, 후기가 돌아와요.',
}
export const STAGES = [
    [0, '1단계'], [60, '2단계'], [180, '3단계'], [360, '4단계'],
] as const
export const STAMPS = {
    pending: ['미분류', 'hello'], restaurant: ['맛집', 'full'], cafe: ['카페', 'letter'], activity: ['나들이', 'trip'],
} as const
export const scores = Array.from({length: 10}, (_, i) => (i + 1) / 2)
// 시도 도장용 그림의 위치이며 장소 좌표로 사용하지 않는다.
