import { expect, it } from 'vitest'
import { meanScore, scoreAt, scoreRows } from './ratings'
import type { Review } from '../../types'

it('snaps to half stars and rounds once at the end', () => {
    expect([-1,0,.1,.11,.45,.99,2].map(scoreAt)).toEqual([.5,.5,.5,1,2.5,5,5])
    expect(meanScore([.5,1,4,5])).toBe(2.6)
    expect(meanScore([4,5,4.5,4.5,5])).toBe(4.6)
})
it('aligns by label without manufacturing missing historic scores', () => {
    const review = (metrics: Review['metrics']) => ({ metrics } as Review)
    expect(scoreRows(review([]),review([{label:'맛', score:4}]))).toEqual([{label:'맛',mine:undefined,other:4}])
    expect(scoreRows(review([]), review([]))).toEqual([])
})
