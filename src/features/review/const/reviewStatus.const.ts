import type { ReviewStatus } from '@/features/review/types/reviewDetail.types'

/** 장소 카드 뱃지처럼 좁은 자리에 쓰는 짧은 라벨입니다. */
export const REVIEW_STATUS_BADGE: Record<ReviewStatus, string> = {
    complete: '둘 다 썼어요',
    none: '아직 안 썼어요',
    'partner-waiting': '내 차례예요',
    'waiting-partner': '상대 기다리는 중',
}
