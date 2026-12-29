import { describe, expect, it } from 'vitest'

import type { Place } from '../../types'
import { sortVisits } from './footprintSort'

const visit = (id: string, changes: Partial<Place> = {}): Place => ({
    id, name: '장소', address: '', region: '', kind: 'visited', category: 'cafe', date: '2026-12-20',
    mine: false, partner: false, version: 1, thumbnail: null, myRated: true, partnerRated: true,
    average: 4.2, ...changes,
})

describe('발자국 정렬', () => {
    it('최신순은 방문일, 기록 시각, 고유 ID 순으로 정렬하며 날짜 미상은 따로 뒤에 둔다', () => {
        const places = [
            visit('a', { recordedAt: '2026-12-20T14:00:00+09:00' }),
            visit('b', { recordedAt: '2026-12-20T06:00:00Z' }),
            visit('c', { recordedAt: '2026-12-20T06:00:00Z' }),
            visit('d'), visit('e', { date: null, recordedAt: '2026-12-25T01:00:00Z' }),
            visit('f', { date: '2026-12-21' }), visit('g', { date: null }),
        ]
        const expected = ['f', 'c', 'b', 'a', 'd', 'e', 'g']
        for (const input of [places, [...places].reverse()]) {
            expect(sortVisits(input, '최신순').map(p => p.id)).toEqual(expected)
            expect(sortVisits(input, '오래된 순').map(p => p.id)).toEqual(['a','b','c','d','f','e','g'])
        }
        expect(sortVisits([visit('id-8'), visit('id-12')], '최신순').map(p => p.id)).toEqual(['id-12', 'id-8'])
    })

    it.each(['별점 높은 순', '별점 낮은 순'] as const)('%s은 화면의 한 자리 평균이 같으면 최신순을 쓴다', order => {
        const places = [
            visit('first', { average: 4.21 }), visit('older', { average: 4.24, date: '2026-12-19' }),
            visit('high', { average: 5, date: null }), visit('low', { average: 0.5 }),
        ]
        const expected = order === '별점 높은 순' ? ['high', 'first', 'older', 'low'] : ['low', 'first', 'older', 'high']
        expect(sortVisits(places, order).map(p => p.id)).toEqual(expected)
    })

    it.each(['별점 높은 순', '별점 낮은 순'] as const)('%s에 비공개 점수는 영향을 주지 않으며 미평가는 마지막이다', order => {
        const places = [
            visit('mine', { partnerRated: false, average: 5, myRating: 5 }),
            visit('their', { myRated: false, average: 0.5, date: '2026-12-21' }),
            visit('neither', { myRated: false, partnerRated: false, date: null }),
            visit('shared', { date: null }), visit('missing', { average: null, date: '2026-12-17' }),
        ]
        const expected = ['shared', 'their', 'mine', 'missing', 'neither']
        expect(sortVisits(places, order).map(p => p.id)).toEqual(expected)
        for (const place of places.slice(0, 3)) place.average = null
        expect(sortVisits(places, order).map(p => p.id)).toEqual(expected)
    })

    it('화면에 보이는 범위를 넘어서 모든 기록을 정렬하고 원래 목록과 핀 순서를 보존한다', () => {
        const input = Object.freeze([...Array.from({ length: 50 }, (_, i) => visit(String(i))),
            visit('high', { average: 5 }), visit('low', { average: 1 })])
        const high = sortVisits(input, '별점 높은 순')
        const low = sortVisits(input, '별점 낮은 순')
        expect(high[0]).toBe(input[50])
        expect(low[0]).toBe(input[51])
        expect(new Set(high)).toEqual(new Set(input))
        expect(new Set(low)).toEqual(new Set(input))
        expect(input[0].id).toBe('0')
    })
})
