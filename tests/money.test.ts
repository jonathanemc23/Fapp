import { describe, expect, it } from 'vitest'
import { formatMoney, minorToInput, parseAmountInput } from '@/utils/money'
import type { CurrencyCode } from '@/types/domain'

const parseAmountInputEs = (raw: string, c: CurrencyCode) => parseAmountInput(raw, c, 'es')
const minorToInputEs = (m: number, c: CurrencyCode) => minorToInput(m, c, 'es')

const nbsp = (s: string) => s.replace(/\s/g, ' ')

describe('formatMoney', () => {
  it('formats COP with dot thousands and no decimals', () => {
    expect(nbsp(formatMoney(1250000, 'COP', { lang: 'es' }))).toBe('$ 1.250.000')
  })
  it('formats negatives with a minus sign', () => {
    expect(nbsp(formatMoney(-45000, 'COP', { lang: 'es' }))).toBe('−$ 45.000')
  })
  it('formats USD cents with comma decimals', () => {
    expect(nbsp(formatMoney(123456, 'USD', { lang: 'es' }))).toMatch(/1\.234,56/)
  })
  it('adds + when signed', () => {
    expect(nbsp(formatMoney(5000, 'COP', { signed: true, lang: 'es' }))).toBe('+$ 5.000')
  })
})

describe('parseAmountInput', () => {
  it('parses COP typed with or without separators', () => {
    expect(parseAmountInputEs('1250000', 'COP')).toEqual({ minor: 1250000, display: '1.250.000' })
    expect(parseAmountInputEs('1.250.000', 'COP')?.minor).toBe(1250000)
    expect(parseAmountInputEs('$ 35.900', 'COP')?.minor).toBe(35900)
  })
  it('ignores decimal marks for COP', () => {
    expect(parseAmountInputEs('12,5', 'COP')?.minor).toBe(125)
  })
  it('parses USD with comma or dot decimals', () => {
    expect(parseAmountInputEs('12,5', 'USD')?.minor).toBe(1250)
    expect(parseAmountInputEs('12.50', 'USD')?.minor).toBe(1250)
    expect(parseAmountInputEs('1.250', 'USD')?.minor).toBe(125000)
    expect(parseAmountInputEs('1.250,99', 'USD')).toEqual({ minor: 125099, display: '1.250,99' })
  })
  it('keeps a trailing decimal mark while typing', () => {
    expect(parseAmountInputEs('1250,', 'USD')).toEqual({ minor: 125000, display: '1.250,' })
  })
  it('rejects empty and absurd amounts', () => {
    expect(parseAmountInputEs('', 'COP')).toBeNull()
    expect(parseAmountInputEs('abc', 'COP')).toBeNull()
    expect(parseAmountInputEs('99999999999999999', 'COP')).toBeNull()
  })
  it('round-trips with minorToInput', () => {
    expect(minorToInputEs(125099, 'USD')).toBe('1.250,99')
    expect(minorToInputEs(1250000, 'COP')).toBe('1.250.000')
    expect(parseAmountInputEs(minorToInputEs(98765, 'EUR'), 'EUR')?.minor).toBe(98765)
  })
})

describe('English formatting', () => {
  it('formats with comma thousands and dot decimals', () => {
    expect(nbsp(formatMoney(1250000, 'COP', { lang: 'en' }))).toBe('$1,250,000')
    expect(nbsp(formatMoney(123456, 'USD', { lang: 'en' }))).toBe('$1,234.56')
  })
  it('parses English input and shows English grouping', () => {
    expect(parseAmountInput('1,250,000', 'COP', 'en')).toEqual({ minor: 1250000, display: '1,250,000' })
    expect(parseAmountInput('1,250.5', 'USD', 'en')).toEqual({ minor: 125050, display: '1,250.5' })
    expect(minorToInput(125099, 'USD', 'en')).toBe('1,250.99')
  })
})
