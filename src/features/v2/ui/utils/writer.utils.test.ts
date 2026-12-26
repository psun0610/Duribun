import { describe, expect, it } from 'vitest'
import type { Tag } from '../../types'
import { initialRubrics, updateRubric, writerCategory, writerRubric } from './writer.utils'

const automatic = {category:'cafe',autoCategory:true,myRated:false,partnerRated:false} as const
const tags:Tag[]=[
    {id:'meal',label:'분위기',category:'restaurant'},
    {id:'cup',label:'분위기',category:'cafe'},
    {id:'view',label:'뷰',category:'cafe'},
    {id:'old',label:'조용해요'},
]

describe('review form',()=>{
    it('allows correction of a suggested type and defers an unclassified review',()=>{
        expect(writerCategory(automatic,'cafe')).toEqual({canChoose:true,category:'cafe'})
        expect(writerCategory(automatic,'restaurant')).toEqual({canChoose:true,category:'restaurant'})
        expect(writerRubric('pending',{},tags)).toBeNull()
        expect(writerCategory({...automatic,category:'pending'},'activity').category).toBe('activity')
    })
    it('keeps overlapping score and tag labels separate when switching and returning',()=>{
        const cafe=updateRubric({},'cafe',{scores:{만족도:5},selected:['cup']})
        const drafts=updateRubric(cafe,'restaurant',{scores:{만족도:2},selected:['meal']})
        const coffee=writerRubric('cafe',drafts,tags)
        expect(coffee?.choices.map(t=>t.id)).toEqual(['cup','view'])
        expect(coffee?.selected).toEqual(['cup'])
        expect(coffee?.metrics.find(m=>m.label==='만족도')?.score).toBe(5)
        expect(writerRubric('restaurant',drafts,tags)?.selected).toEqual(['meal'])
        expect(writerRubric('restaurant',drafts,tags)?.metrics.find(m=>m.label==='만족도')?.score).toBe(2)
    })
    it('uses the partner’s committed rubric after a racing first review without copying answers',()=>{
        const drafts=updateRubric({},'cafe',{scores:{만족도:5},selected:['cup']})
        const partner=writerCategory({category:'restaurant',myRated:false,partnerRated:true},'cafe')
        expect(partner).toEqual({canChoose:false,category:'restaurant'})
        const form=writerRubric(partner.category,drafts,tags)
        expect(form?.metrics.every(m=>m.score===0)).toBe(true)
        expect(form?.selected).toEqual([])
        expect(form?.choices.map(t=>t.id)).toEqual(['meal'])
    })
    it('respects an explicit user choice and keeps existing review scores and legacy tags',()=>{
        expect(writerCategory({...automatic,autoCategory:false},'activity')).toEqual({canChoose:false,category:'cafe'})
        const myReview={metrics:[{label:'커피맛',score:4}],tagIds:['old'],rating:4,comment:'좋아요',edited:false,legacy:true,incomplete:false}
        const form=writerRubric('cafe',initialRubrics({category:'cafe',myReview}),tags)
        expect(form?.metrics.find(m=>m.label==='커피맛')?.score).toBe(4)
        expect(form?.selected).toEqual(['old'])
        expect(form?.choices.map(t=>t.id)).toEqual(['cup','view','old'])
    })
})
