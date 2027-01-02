import { describe, expect, it } from 'vitest'
import { matchesReviewTag, reviewHashtag, reviewTagLabel } from './reviewTags'

describe('review tags',()=>{
    it('uses the editor wording for hashtags',()=>{
        expect(['맛','서비스','데이트 추천','분위기'].map(reviewHashtag))
            .toEqual(['#맛있어요','#친절해요','#데이트하기좋아요','#분위기가좋아요'])
    })
    it('preserves new labels and already formatted wording',()=>{
        expect(reviewTagLabel('조용해요')).toBe('조용해요')
        expect(reviewTagLabel('분위기가 좋아요')).toBe('분위기가 좋아요')
    })
    it('finds both stored names and display text',()=>{
        for(const term of ['서비스','친절해요','#친절해요','데이트추천','데이트하기 좋아요','#데이트하기좋아요'])
            expect(matchesReviewTag(['서비스','데이트 추천'],term)).toBe(true)
        expect(matchesReviewTag(['서비스'],'#맛')).toBe(false)
    })
})
