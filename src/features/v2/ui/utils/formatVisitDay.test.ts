import { expect, it } from 'vitest'
import { formatVisitDay } from './journal.utils'

it('only shortens visit dates inside the current Korean year',()=>{
    expect(formatVisitDay('2026-01-09','2026-12-31')).toBe('1월 9일')
    expect(formatVisitDay('2026-01-09','2027-01-01')).toBe('2026년 1월 9일')
    expect(formatVisitDay(null,'2026-12-31')).toBe('날짜 미상')
})
