import { expect, it } from 'vitest'

import { dayInKorea } from '../../utils/journal.utils'
import { togetherDays, validDay } from './pair.utils'

it('counts the first day as one and changes at midnight in Korea', () => {
    const midnight = Date.parse('2026-01-01T00:00:00+09:00')
    expect(togetherDays('2025-12-31', dayInKorea(midnight - 1))).toBe(1)
    expect(togetherDays('2025-12-31', dayInKorea(midnight))).toBe(2)
})

it('keeps a valid day after changing year or month', () => {
    const today = '2026-01-02'
    expect(validDay(2026, 12, 31, today)).toBe(today)
    expect(validDay(2024, 2, 31, today)).toBe('2024-02-29')
    expect(validDay(2025, 2, 29, today)).toBe('2025-02-28')
})
