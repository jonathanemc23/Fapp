import { describe, expect, it } from 'vitest'
import { isValidISODate, monthsBetween, rangeForPreset } from '@/utils/dates'

describe('dates', () => {
  const today = new Date(2026, 11, 12) // 12 Dec 2026
  it('builds period presets', () => {
    expect(rangeForPreset('this_month', today)).toEqual({ start: '2026-12-01', end: '2026-12-31' })
    expect(rangeForPreset('prev_month', today)).toEqual({ start: '2026-11-01', end: '2026-11-30' })
    expect(rangeForPreset('last_3', today)).toEqual({ start: '2026-10-01', end: '2026-12-31' })
    expect(rangeForPreset('last_6', today)).toEqual({ start: '2026-07-01', end: '2026-12-31' })
    expect(rangeForPreset('this_year', today)).toEqual({ start: '2026-01-01', end: '2026-12-31' })
  })
  it('handles January rolling back to December', () => {
    expect(rangeForPreset('prev_month', new Date(2027, 0, 5))).toEqual({ start: '2026-12-01', end: '2026-12-31' })
  })
  it('validates dates', () => {
    expect(isValidISODate('2026-02-28')).toBe(true)
    expect(isValidISODate('2026-02-29')).toBe(false)
    expect(isValidISODate('2026-13-01')).toBe(false)
  })
  it('lists months across years', () => {
    expect(monthsBetween('2026-11-15', '2027-01-02')).toEqual(['2026-11', '2026-12', '2027-01'])
  })
})
