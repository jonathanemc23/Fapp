import { describe, expect, it } from 'vitest'
import { formatMoney, minorToInput, parseAmountInput } from '@/utils/money'

const nbsp = (s: string) => s.replace(/\s/g, ' ')

describe('formatMoney', () => {
  it('formats COP with dot thousands and no decimals', () => {
    expect(nbsp(formatMoney(1250000, 'COP'))).toBe('$ 1.250.000')
  })
  it('formats negatives with a minus sign', () => {
    expect(nbsp(formatMoney(-45000, 'COP'))).toBe('−$ 45.000')
  })
  it('formats USD cents with comma decimals', () => {
    expect(nbsp(formatMoney(123456, 'USD'))).toMatch(/1\.234,56/)
  })
  it('adds + when signed', () => {
    expect(nbsp(formatMoney(5000, 'COP', { signed: true }))).toBe('+$ 5.000')
  })
})

describe('parseAmountInput', () => {
  it('parses COP typed with or without separators', () => {
    expect(parseAmountInput('1250000', 'COP')).toEqual({ minor: 1250000, display: '1.250.000' })
    expect(parseAmountInput('1.250.000', 'COP')?.minor).toBe(1250000)
    expect(parseAmountInput('$ 35.900', 'COP')?.minor).toBe(35900)
  })
  it('ignores decimal marks for COP', () => {
    expect(parseAmountInput('12,5', 'COP')?.minor).toBe(125)
  })
  it('parses USD with comma or dot decimals', () => {
    expect(parseAmountInput('12,5', 'USD')?.minor).toBe(1250)
    expect(parseAmountInput('12.50', 'USD')?.minor).toBe(1250)
    expect(parseAmountInput('1.250', 'USD')?.minor).toBe(125000)
    expect(parseAmountInput('1.250,99', 'USD')).toEqual({ minor: 125099, display: '1.250,99' })
  })
  it('keeps a trailing decimal mark while typing', () => {
    expect(parseAmountInput('1250,', 'USD')).toEqual({ minor: 125000, display: '1.250,' })
  })
  it('rejects empty and absurd amounts', () => {
    expect(parseAmountInput('', 'COP')).toBeNull()
    expect(parseAmountInput('abc', 'COP')).toBeNull()
    expect(parseAmountInput('99999999999999999', 'COP')).toBeNull()
  })
  it('round-trips with minorToInput', () => {
    expect(minorToInput(125099, 'USD')).toBe('1.250,99')
    expect(minorToInput(1250000, 'COP')).toBe('1.250.000')
    expect(parseAmountInput(minorToInput(98765, 'EUR'), 'EUR')?.minor).toBe(98765)
  })
})
