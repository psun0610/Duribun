import type {
    ReviewCategory,
    ReviewRatingOption,
    ReviewTagOption,
} from '../types/reviewSubmission.types'

export const REVIEW_RATING_OPTIONS: Record<
    ReviewCategory,
    ReviewRatingOption[]
> = {
    activity: [
        { key: 'fun', label: '재미' },
        { key: 'accessibility', label: '접근성' },
        { key: 'value', label: '가성비' },
        { key: 'satisfaction', label: '만족도' },
    ],
    cafe: [
        { key: 'coffee', label: '커피맛' },
        { key: 'dessert', label: '디저트' },
        { key: 'mood', label: '분위기' },
        { key: 'seat_comfort', label: '좌석편의' },
        { key: 'satisfaction', label: '만족도' },
    ],
    restaurant: [
        { key: 'taste', label: '맛' },
        { key: 'mood', label: '분위기' },
        { key: 'value', label: '가성비' },
        { key: 'satisfaction', label: '만족도' },
    ],
}

export const REVIEW_TAG_OPTIONS: Record<ReviewCategory, ReviewTagOption[]> = {
    activity: [
        { label: '분위기', value: '분위기' },
        { label: '재미', value: '재미' },
        { label: '예약 추천', value: '예약 추천' },
        { label: '사진 명소', value: '사진 명소' },
        { label: '데이트 추천', value: '데이트 추천' },
        { label: '다시 가고 싶음', value: '다시 가고 싶음' },
    ],
    cafe: [
        { label: '분위기', value: '분위기' },
        { label: '맛', value: '맛' },
        { label: '서비스', value: '서비스' },
        { label: '가격', value: '가격' },
        { label: '뷰', value: '뷰' },
        { label: '사진 명소', value: '사진 명소' },
    ],
    restaurant: [
        { label: '분위기', value: '분위기' },
        { label: '맛', value: '맛' },
        { label: '서비스', value: '서비스' },
        { label: '가격', value: '가격' },
        { label: '사진 명소', value: '사진 명소' },
        { label: '데이트 추천', value: '데이트 추천' },
    ],
}
