import { describe, expect, it } from 'vitest'
import type { Hit } from '../../types'
import { appendPlaces, suggestedCategory } from './registration.utils'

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

describe('date search pages', () => {
    const place = (providerId:string, categoryHint:string):Hit => ({
        providerId, categoryHint, category:null, name:'테스트 카페', token:'', address:'', roadAddress:'', providerUrl:'',
    })
    it('uses the category, not a matching name, and keeps pagination after filtering', () => {
        const hits = ['의료,건강 > 병원','의료,건강 > 약국','교통 > 주차장','학교','기타'].map((label,i)=>place(String(i),label))
        const result=appendPlaces(undefined,{ok:true,hits,nextPage:2})
        expect(result.hits).toEqual([])
        expect(result.nextPage).toBe(2)
    })
    it('retains ordering, matched records and skips duplicates across pages', () => {
        const cafe=place('1','음식점 > 카페')
        const park=place('2','여행 > 관광,명소 > 공원')
        const gallery=place('3','문화,예술 > 미술관')
        const match={providerId:'1',id:'found',version:1,kind:'visited' as const,name:'카페',address:''}
        const first=appendPlaces(undefined,{ok:true,hits:[cafe,park],matches:[match],nextPage:2})
        const last=appendPlaces(first,{ok:true,hits:[park,gallery,gallery]})
        expect(last.hits).toEqual([cafe,park,gallery])
        expect(last.matches).toEqual([match])
        expect(last.nextPage).toBeUndefined()
    })
})
