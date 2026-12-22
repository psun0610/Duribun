import type { Category, Filter } from '../../types'

export const categories: Record<Category, string> = {
    restaurant: '음식점', cafe: '카페', activity: '놀거리',
}
export const categoryKeys = Object.keys(categories) as Category[]
export const interests: [Filter, string][] = [
    ['all', '전체'], ['both', '둘 다'], ['mine', '나만'], ['partner', '상대만'],
]
export const errors: Record<string, string> = {
    invalid: '입력한 내용을 다시 확인해 주세요.',
    forbidden: '이 기록을 열 수 없어요. 목록에서 다시 확인해 주세요.',
    unauthorized: '다시 로그인해 주세요.',
    locked: '연결 상태가 바뀌었어요.',
    expired: '이미 취소 기한이 지났어요.',
    conflict: '먼저 저장된 변경이 있어요. 최신 내용을 확인하고 다시 선택해 주세요.',
    not_found: '목록이 바뀌었어요. 새로 확인한 뒤 다시 선택해 주세요.',
    has_data: '사진이나 평가가 있어 방문을 취소할 수 없어요.',
    photo_limit: '사진 10장을 모두 채웠어요. 내 사진을 먼저 지워 주세요.',
    invalid_photo: '사진의 형식과 크기를 확인해 주세요.',
    missing_file: '사진을 다시 골라 주세요.',
    rate_limit: '잠시 뒤 다시 검색해 주세요.',
    unknown: '저장 결과를 아직 확인할 수 없어요. 같은 내용으로 다시 확인해 주세요.',
    unavailable: '연결 상태를 확인하고 다시 시도해 주세요.',
}
export const copy = {
    home: '우리가 다녀온 곳', wish: '가볼 곳', me: '마이',
    add: '장소 추가', candidate: '가볼 곳에 저장', visited: '다녀온 곳 기록',
    profile: '내 프로필', disconnect: '연결 끊기', legacy: '이전 기록 · 방문 확인 필요',
    photo: '사진은 두 사람에게 바로 보여요.',
    review: '두 사람이 별점을 남기면 서로의 평가가 열려요.',
    busy: '저장 결과를 확인하고 있어요.',
    loading: '기록을 불러오고 있어요.',
    discard: '작성 중인 내용이 사라져요. 나갈까요?',
    expire: '신청 후 168시간이 지나기 전까지 둘 중 누구나 취소할 수 있어요. 이후에는 되돌릴 수 없어요.',
    scope: '커플 연결, 가볼 곳과 관심, 방문, 사진, 평가, 예전 친구 관계와 필터가 지워져요. 내 계정과 프로필은 남아요.',
    restore: '취소하면 가볼 곳과 관심, 방문, 사진, 평가가 돌아와요.',
}
export const scores = Array.from({length: 10}, (_, i) => (i + 1) / 2)
