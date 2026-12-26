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
    forbidden: '이 기록을 열 수 없어요. 목록에서 다시 확인해 주세요.',
    unauthorized: '다시 로그인해 주세요.',
    locked: '연결 상태가 바뀌었어요.',
    expired: '이미 취소 기한이 지났어요.',
    conflict: '먼저 저장된 변경이 있어요. 최신 내용을 확인하고 다시 선택해 주세요.',
    not_found: '목록이 바뀌었어요. 새로 확인한 뒤 다시 선택해 주세요.',
    has_data: '사진이나 평가가 있어 방문을 취소할 수 없어요.',
    photo_required: '후기에 사진을 한 장 이상 남겨 주세요.',
    photo_limit: '사진 10장을 모두 채웠어요. 내 사진을 먼저 지워 주세요.',
    invalid_photo: '사진의 형식과 크기를 확인해 주세요.',
    missing_file: '사진을 다시 골라 주세요.',
    rate_limit: '잠시 뒤 다시 검색해 주세요.',
    unknown: '저장 결과를 아직 확인할 수 없어요. 같은 내용으로 다시 확인해 주세요.',
    unavailable: '연결 상태를 확인하고 다시 시도해 주세요.',
}
export const copy = {
    home: '홈', wish: '데이트 픽', map: '지도', me: '마이',
    add: '장소 추가', candidate: '데이트 후보 추가', visited: '다녀온 곳 기록',
    profile: '내 프로필', disconnect: '연결 끊기', legacy: '방문 확인이 필요한 이전 기록',
    photo: '두 사람이 후기를 남기면 서로의 사진을 볼 수 있어요.',
    review: '두 사람이 별점을 남기면 서로의 평가가 열려요.',
    busy: '저장 결과를 확인하고 있어요.',
    loading: '기록을 불러오고 있어요.',
    discard: '작성 중인 내용이 사라져요. 나갈까요?',
    expire: '신청 후 168시간이 지나기 전까지 둘 중 누구나 취소할 수 있어요. 이후에는 되돌릴 수 없어요.',
    scope: '커플 연결, 데이트 픽, 방문, 사진, 후기, 예전 친구 관계와 필터가 지워져요. 내 계정과 프로필은 남아요.',
    restore: '취소하면 데이트 픽, 방문, 사진, 후기가 돌아와요.',
}
export const STAGES = [
    [0, '아기 두리'], [1, '첫발을 뗀 두리'], [3, '산책하는 두리'],
    [10, '탐험가 두리'], [20, '모험왕 두리'],
] as const
export const STAMPS = {
    pending: ['미분류', 'hello'], restaurant: ['맛집', 'full'], cafe: ['카페', 'letter'], activity: ['나들이', 'trip'],
} as const
export const scores = Array.from({length: 10}, (_, i) => (i + 1) / 2)
// 시도 도장용 그림의 위치이며 장소 좌표로 사용하지 않는다.
export const COUNTRY = "M114 65L129 48L152 47L160 37L177 42L195 36L210 38L227 20L238 45L257 74L265 93L284 115L292 141L289 163L295 181L286 198L298 192L294 210L288 222L279 228L278 246L269 249L262 261L243 263L235 270L213 263L211 271L200 264L190 272L186 262L173 271L172 283L163 271L152 287L141 279L127 293L125 284L117 298L108 280L95 301L92 282L82 275L91 266L80 251L93 249L86 237L92 230L97 235L105 219L100 214L110 199L99 191L106 184L99 164L88 168L80 153L89 151L79 141L92 136L94 126L106 138L114 130L124 142L120 119L112 109L117 100L108 90L119 82L106 76Z M65 338 Q87 320 120 327 Q137 335 109 348 Q56 360 65 338Z"
export const SLOTS:Record<string,number[]> = {서울:[136,72],인천:[73,92],경기:[166,110],강원:[230,58],세종:[151,151],충남:[86,155],충북:[210,139],대전:[158,188],경북:[269,161],대구:[218,194],울산:[286,207],부산:[267,253],경남:[201,243],전북:[103,209],광주:[132,249],전남:[88,290],제주:[99,338]}
