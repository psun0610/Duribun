import type { RankingBy, RankingPeriod } from '../types/ranking.types'

export const rankingOptions = (partner: string) => [
    ['average', '둘의 평균', '둘의 평균'],
    ['mine', '내 순위', '내 점수'],
    ['partner', `${partner} 순위`, `${partner} 점수`],
] as const satisfies readonly [RankingBy, string, string][]

export const RANKING_PERIODS = {
    all: '전체',
    year: '올 한 해',
    month: '이번 달',
} as const satisfies Record<RankingPeriod, string>

export const RANKING_OPTIONS = ['all', 'year', 'month'] as const

export const RANKING_COPY = {
    title: '우리 랭킹',
    back: '홈으로 돌아가기',
    category: '장소 분류',
    by: '순위 기준',
    period: '기간 선택',
    rules: '둘 다 후기를 남긴 장소만 비교해요. 같은 점수는 공동 순위로 표시하고, 날짜를 모르는 곳은 기간을 전체로 선택하면 볼 수 있어요.',
    empty: '아직 둘이 쓴 후기가 없어요',
    emptyPeriod: '이 기간에 둘이 쓴 후기가 없어요',
    reset: '전체 보기',
    shared: '공동',
    first: '1위',
    unread: '미확인 후기',
}
