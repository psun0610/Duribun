import { expect, it } from 'vitest'
import { refreshDrop, rubberBand } from './motion'

it('resists overscroll with diminishing travel and symmetric limits',()=>{
    expect(rubberBand(0,40)).toBe(0)
    expect(rubberBand(-85,40)).toBe(-rubberBand(85,40))
    expect(rubberBand(200,40)).toBeLessThan(2*rubberBand(100,40))
    expect(rubberBand(10000,40)).toBeLessThan(40)
})

it('pull resistance stays continuous through the refresh threshold',()=>{
    expect(refreshDrop(-1)).toBe(0)
    expect(refreshDrop(1)).toBeCloseTo(52)
    expect(refreshDrop(10)).toBeLessThan(72)
    expect(refreshDrop(1.001)-52).toBeCloseTo(52-refreshDrop(.999),4)
})
