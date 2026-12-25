import { describe, expect, it } from 'vitest'
import { suggestedCategory } from './registration.utils'

describe('automatic category', () => {
    it.each([
        ['음식점 > 카페 > 커피전문점', 'cafe'],
        ['음식점 > 한식', 'restaurant'],
        ['문화 > 영화관', 'activity'],
        ['학교', null],
    ])('classifies %s without guessing unknown categories', (categoryHint,expected) => {
        expect(suggestedCategory({category:null,categoryHint})).toBe(expected)
    })
    it('prefers a known category', () => {
        expect(suggestedCategory({category:'activity',categoryHint:'카페'})).toBe('activity')
    })
})
