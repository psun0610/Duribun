import { describe, expect, it } from 'vitest'

import { DISTRICTS } from '../const/districts.const'
import { REGION_NAMES } from '../const/map.const'
import { registrationArea, suggestedCategory, recordName } from './registration.utils'

describe('registration areas', () => {
    it('uses the same regions as the map', () => {
        expect(Object.keys(DISTRICTS).sort()).toEqual([...REGION_NAMES].sort())
    })
    it.each([
        ['대구광역시 중구 동성로 12', '', '대구 중구'],
        ['대구 수성구 범어동 24', '', '대구 수성구'],
        ['대한민국 경기도 화성시 동탄구 동탄대로 1', '', '경기 화성시 동탄구'],
        ['세종특별자치시 한누리대로 1', '', '세종'],
        ['서울', '서울 마포구 합정동', '서울 마포구'],
        ['', '부산광역시 수영구 광안동', '부산 수영구'],
        ['제주특별자치도 제주시 한림읍', '', '제주 제주시'],
        ['서울 알수없는구 1', '', '서울'],
        ['미확인 거리', '', ''],
    ])('matches only the region and district for %s', (roadAddress,address,result) => {
        expect(registrationArea({roadAddress,address})).toBe(result)
    })
})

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

it('does not save a region-only search as a display name', () => {
    for (const query of ['대구', '대구광역시', '중구', '대구 중구']) expect(recordName(query,'대구 중구')).toBe('')
    expect(recordName(' 대구 골목식당 ','대구 중구')).toBe('대구 골목식당')
})

it('recognizes full province names without shortening the user’s place title', () => {
    expect(recordName('대구광역시 중구', '대구 중구')).toBe('')
    expect(recordName(' 대한민국  부산광역시   수영구 ', '부산 수영구')).toBe('')
    expect(recordName('경기도 수원시 영통구', '경기 수원시 영통구')).toBe('')
    expect(recordName('대구광역시 중구  골목식당', '대구 중구')).toBe('대구광역시 중구  골목식당')
})
