import { describe, expect, it } from 'vitest'

import type { Place } from '../../types'
import { dayInKorea } from './journal.utils'
import { rankPlaces } from './ranking.utils'

const visit = (id: string, changes: Partial<Place> = {}): Place => ({
    id, name: '장소', address: '', region: '', kind: 'visited', category: 'cafe', date: '2026-12-20',
    mine: false, partner: false, version: 1, thumbnail: null, myRated: true, partnerRated: true,
    average: 4.8, myRating: 5, partnerRating: 4.5, ...changes,
})

describe('우리 랭킹', () => {
    it('후기를 둘 다 공개하고 분류가 확정된 방문만 모든 기준에서 집계한다', () => {
        const hidden = [
            visit('pick', { kind: 'candidate' }), visit('old', { kind: 'legacy' }),
            visit('pending', { category: 'pending' }), visit('suggested', { autoCategory: true }),
            visit('mine', { partnerRated: false }), visit('partner', { myRated: false }),
            ...[undefined, null, NaN, Infinity, 0.4, 5.1].map(average => visit(String(average), { average })),
        ]
        for (const by of ['average', 'mine', 'partner'] as const) {
            expect(rankPlaces(hidden, 'cafe', 'all', by)).toEqual([])
        }
    })

    it('홈 기본 순위에는 전체 기간의 평균을 사용하고 분류를 섞지 않는다', () => {
        const cafe = visit('a', { date: null, recordedAt: '2026-12-01T00:00:00Z' })
        const places = [cafe, visit('b', { category: 'restaurant' }), visit('c', { category: 'activity' })]
        expect(rankPlaces(places, 'cafe')).toEqual([{ place: cafe, rank: 1, score: 4.8 }])
        expect(rankPlaces(places, 'cafe', 'year', 'average', '2026-12-31')).toEqual([])
        expect(rankPlaces(places, 'cafe', 'month', 'average', '2026-12-31')).toEqual([])
        expect(rankPlaces(places, 'restaurant')[0].place.id).toBe('b')
        expect(rankPlaces(places, 'activity')[0].place.id).toBe('c')
    })

    it('확정된 방문일을 한국의 올해와 이번 달에 맞추고 새해 자정부터 바꾼다', () => {
        const visits = [visit('last', { date: '2025-12-31' }), visit('spring', { date: '2026-04-30' }),
            visit('december'), visit('january', { date: '2027-01-01' })]
        const ids = (period: 'month' | 'year', instant: string) =>
            rankPlaces(visits, 'cafe', period, 'average', dayInKorea(Date.parse(instant))).map(row => row.place.id)
        expect(ids('year', '2026-12-31T14:59:59Z')).toEqual(['december', 'spring'])
        expect(ids('month', '2026-12-31T14:59:59Z')).toEqual(['december'])
        expect(ids('year', '2026-12-31T15:00:00Z')).toEqual(['january'])
        expect(ids('month', '2026-12-31T15:00:00Z')).toEqual(['january'])
        expect(ids('month', '2027-01-31T15:00:00Z')).toEqual([])
    })

    it('같은 표시 점수는 공동 순위로, 이어지는 순위는 인원 수를 반영해 표시한다', () => {
        const places = [visit('d', { average: 0.5 }), visit('b', { average: 5 }), visit('a', { average: 5 }),
            visit('c', { average: 4.75 }), visit('e', { date: '2026-12-21' }), visit('u', { date: null })]
        const rows = rankPlaces(places, 'cafe')
        expect(rows.map(({ place, rank, score }) => [place.id, rank, score])).toEqual([
            ['a', 1, 5], ['b', 1, 5], ['e', 3, 4.8], ['c', 3, 4.8], ['u', 3, 4.8], ['d', 6, 0.5],
        ])
        expect(places.map(place => place.id)).toEqual(['d', 'b', 'a', 'c', 'e', 'u'])
    })

    it('같은 기간과 분류에서 평가자를 바꾸고 개인별 점수 누락 시 평균으로 대체하지 않는다', () => {
        const visits = [visit('a'), visit('b', { myRating: 4, partnerRating: 5, average: 4.5 }),
            visit('c', { myRating: 4, partnerRating: null, average: 4.5 }), visit('d', { date: null })]
        const ids = (by: 'average' | 'mine' | 'partner') => rankPlaces(visits, 'cafe', 'month', by, '2026-12-31')
            .map(({ place, rank, score }) => [place.id, rank, score])
        expect(ids('average')).toEqual([['a', 1, 4.8], ['b', 2, 4.5], ['c', 2, 4.5]])
        expect(ids('mine')).toEqual([['a', 1, 5], ['b', 2, 4], ['c', 2, 4]])
        expect(ids('partner')).toEqual([['b', 1, 5], ['a', 2, 4.5]])
    })
})
