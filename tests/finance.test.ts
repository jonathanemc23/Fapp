import { describe, expect, it } from 'vitest'
import {
  accountBalance,
  accountBalances,
  convertMinor,
  financialPosition,
  monthlySeries,
  periodTotals,
  spendingByCategory,
} from '@/services/finance'
import type { Category, ExchangeRate } from '@/types/domain'
import { breakdownForParent, rollUpToParent } from '@/services/finance'
import { account, tx } from './helpers'

const DEC = { start: '2026-12-01', end: '2026-12-31' }

describe('account balances', () => {
  const nomina = account({ name: 'Nómina', openingBalance: 2_000_000 })
  const efectivo = account({ name: 'Efectivo', type: 'cash', openingBalance: 150_000 })
  const txs = [
    tx({ type: 'income', amount: 4_500_000, accountId: nomina.id, date: '2026-12-01' }),
    tx({ type: 'expense', amount: 1_800_000, accountId: nomina.id, date: '2026-12-02' }),
    tx({ type: 'expense', amount: 32_500, accountId: efectivo.id, date: '2026-12-03' }),
    tx({ type: 'transfer', amount: 200_000, accountId: nomina.id, toAccountId: efectivo.id, categoryId: null, date: '2026-12-04' }),
  ]

  it('adds income and subtracts expenses from the opening balance', () => {
    expect(accountBalance(nomina, txs)).toBe(2_000_000 + 4_500_000 - 1_800_000 - 200_000)
  })
  it('moves transfers between accounts without changing the total', () => {
    expect(accountBalance(efectivo, txs)).toBe(150_000 - 32_500 + 200_000)
    const all = accountBalances([nomina, efectivo], txs)
    const total = [...all.values()].reduce((a, b) => a + b, 0)
    expect(total).toBe(2_000_000 + 150_000 + 4_500_000 - 1_800_000 - 32_500)
  })
  it('matches between single and bulk computation', () => {
    const all = accountBalances([nomina, efectivo], txs)
    expect(all.get(nomina.id)).toBe(accountBalance(nomina, txs))
    expect(all.get(efectivo.id)).toBe(accountBalance(efectivo, txs))
  })
  it('respects the as-of date', () => {
    expect(accountBalance(nomina, txs, '2026-12-01')).toBe(6_500_000)
  })
  it('ignores movements dated before the opening date', () => {
    const late = account({ openingBalance: 100, openingDate: '2026-12-10' })
    const t = [tx({ type: 'expense', amount: 50, accountId: late.id, date: '2026-12-09' })]
    expect(accountBalance(late, t)).toBe(100)
  })
  it('handles a refund as money back into the account', () => {
    const t = [
      tx({ type: 'expense', amount: 120_000, accountId: nomina.id }),
      tx({ type: 'refund', amount: 120_000, accountId: nomina.id }),
    ]
    expect(accountBalance(nomina, t)).toBe(2_000_000)
  })
})

describe('credit cards', () => {
  const bank = account({ openingBalance: 3_000_000 })
  const card = account({ type: 'credit_card', openingBalance: -500_000 })
  const txs = [
    tx({ type: 'expense', amount: 300_000, accountId: card.id, date: '2026-12-02' }),
    tx({ type: 'transfer', amount: 800_000, accountId: bank.id, toAccountId: card.id, categoryId: null, date: '2026-12-20' }),
  ]
  it('a purchase increases debt and a payment clears it', () => {
    expect(accountBalance(card, txs, '2026-12-10')).toBe(-800_000)
    expect(accountBalance(card, txs)).toBe(0)
    expect(accountBalance(bank, txs)).toBe(2_200_000)
  })
  it('counts the purchase once as an expense and the payment never', () => {
    const t = periodTotals(txs, DEC, 'COP')
    expect(t.expenses).toBe(300_000)
    expect(t.income).toBe(0)
  })
  it('reports card debt as a liability', () => {
    const p = financialPosition([bank, card], txs, 'COP', [], '2026-12-10')
    expect(p.assets).toBe(3_000_000)
    expect(p.liabilities).toBe(800_000)
    expect(p.netWorth).toBe(2_200_000)
    expect(p.available).toBe(3_000_000)
  })
})

describe('period totals', () => {
  const a = account()
  const txs = [
    tx({ type: 'income', amount: 5_000_000, accountId: a.id, categoryId: 'salario', date: '2026-12-01' }),
    tx({ type: 'expense', amount: 1_200_000, accountId: a.id, categoryId: 'vivienda', date: '2026-12-05' }),
    tx({ type: 'expense', amount: 300_000, accountId: a.id, categoryId: 'mercado', date: '2026-12-06' }),
    tx({ type: 'refund', amount: 50_000, accountId: a.id, categoryId: 'mercado', date: '2026-12-07' }),
    tx({ type: 'expense', amount: 999_999, accountId: a.id, categoryId: 'mercado', date: '2026-11-30' }),
    tx({ type: 'transfer', amount: 700_000, accountId: a.id, toAccountId: 'x', categoryId: null, date: '2026-12-08' }),
  ]
  it('computes income, expenses net of refunds and net flow, excluding transfers and other months', () => {
    const t = periodTotals(txs, DEC, 'COP')
    expect(t).toMatchObject({ income: 5_000_000, expenses: 1_450_000, net: 3_550_000, unconverted: 0 })
    expect(t.savingsRate).toBeCloseTo(0.71)
  })
  it('returns a null savings rate when there is no income', () => {
    expect(periodTotals([], DEC, 'COP').savingsRate).toBeNull()
  })
  it('groups spending by category with refunds subtracted', () => {
    expect(spendingByCategory(txs, DEC, 'COP')).toEqual([
      { categoryId: 'vivienda', amount: 1_200_000 },
      { categoryId: 'mercado', amount: 250_000 },
    ])
  })
  it('builds one point per month including empty months', () => {
    const s = monthlySeries(txs, { start: '2026-10-01', end: '2026-12-31' }, 'COP')
    expect(s.map((p) => p.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(s[0]).toMatchObject({ income: 0, expenses: 0, net: 0 })
    expect(s[1].expenses).toBe(999_999)
    expect(s[2]).toMatchObject({ income: 5_000_000, expenses: 1_450_000 })
  })
})

describe('multi-currency', () => {
  const rates: ExchangeRate[] = [
    { id: '1', from: 'USD', to: 'COP', rate: '4000', date: '2026-11-01' },
    { id: '2', from: 'USD', to: 'COP', rate: '4100', date: '2026-12-01' },
  ]
  it('converts with the rate on or before the date', () => {
    expect(convertMinor(1000, 'USD', 'COP', rates, '2026-11-15')).toBe(40_000)
    expect(convertMinor(1000, 'USD', 'COP', rates, '2026-12-15')).toBe(41_000)
    expect(convertMinor(1000, 'USD', 'COP', rates)).toBe(41_000)
  })
  it('uses inverse rates', () => {
    expect(convertMinor(41_000, 'COP', 'USD', rates)).toBe(1000)
  })
  it('never assumes 1:1 when a rate is missing', () => {
    expect(convertMinor(1000, 'EUR', 'COP', rates)).toBeNull()
    const usd = account({ currency: 'USD' })
    const t = periodTotals(
      [tx({ type: 'expense', amount: 1000, currency: 'EUR', accountId: usd.id })],
      DEC,
      'COP',
      rates,
    )
    expect(t.expenses).toBe(0)
    expect(t.unconverted).toBe(1)
  })
})

describe('subcategories', () => {
  const cat = (id: string, parentId: string | null = null) => ({ id, parentId }) as Category
  const cats = new Map([cat('food'), cat('groceries', 'food'), cat('restaurants', 'food'), cat('housing')].map((c) => [c.id, c]))
  const items = [
    { categoryId: 'groceries', amount: 300_000 },
    { categoryId: 'housing', amount: 1_200_000 },
    { categoryId: 'restaurants', amount: 150_000 },
    { categoryId: 'food', amount: 50_000 },
  ]
  it('rolls subcategory spending up into the main category', () => {
    expect(rollUpToParent(items, cats)).toEqual([
      { categoryId: 'housing', amount: 1_200_000 },
      { categoryId: 'food', amount: 500_000 },
    ])
  })
  it('breaks a main category down into its subcategories and its own amount', () => {
    expect(breakdownForParent(items, 'food', cats)).toEqual([
      { categoryId: 'groceries', amount: 300_000 },
      { categoryId: 'restaurants', amount: 150_000 },
      { categoryId: 'food', amount: 50_000 },
    ])
  })
  it('keeps totals equal before and after roll-up', () => {
    const sum = (xs: { amount: number }[]) => xs.reduce((s, x) => s + x.amount, 0)
    expect(sum(rollUpToParent(items, cats))).toBe(sum(items))
  })
})

describe('attributeBreakdowns', () => {
  it('counts and sums records per answer, including follow-ups only when shown', async () => {
    const { attributeBreakdowns } = await import('@/services/finance')
    const base = { kind: 'expense' as const, icon: 'car', color: '#000000', isActive: true, sortOrder: 0, createdAt: '', updatedAt: '' }
    const transport: Category = { ...base, id: 'tr', name: 'Transport', parentId: null }
    const taxi: Category = {
      ...base, id: 'taxi', name: 'Taxi', parentId: 'tr',
      fields: [
        { id: 'prov', label: 'Provider', type: 'select', options: ['Uber', 'DiDi'], required: false },
        { id: 'other', label: 'Someone else', type: 'boolean', required: false },
        { id: 'who', label: 'Who', type: 'text', required: false, showIf: { fieldId: 'other', value: true } },
      ],
    }
    const cats = new Map([transport, taxi].map((c) => [c.id, c]))
    const r = { start: '2026-12-01', end: '2026-12-31' }
    const txs = [
      tx({ type: 'expense', amount: 10_000, accountId: 'a', categoryId: 'taxi', attributes: { prov: 'Uber' } }),
      tx({ type: 'expense', amount: 20_000, accountId: 'a', categoryId: 'taxi', attributes: { prov: 'DiDi', other: true, who: 'Ana ' } }),
      tx({ type: 'expense', amount: 5_000, accountId: 'a', categoryId: 'taxi', attributes: { prov: 'DiDi', other: true, who: 'ana' } }),
      tx({ type: 'expense', amount: 7_000, accountId: 'a', categoryId: 'taxi' }),
      tx({ type: 'refund', amount: 1_000, accountId: 'a', categoryId: 'taxi', attributes: { prov: 'Uber' } }),
      tx({ type: 'expense', amount: 99_000, accountId: 'a', categoryId: 'taxi', date: '2026-11-30', attributes: { prov: 'Uber' } }),
    ]
    const out = attributeBreakdowns(txs, r, 'expense', new Set(['tr', 'taxi']), cats, 'COP')
    const by = (id: string) => out.find((f) => f.field.id === id)!.groups.map((g) => [g.value, g.count, g.amount])
    expect(by('prov')).toEqual([['DiDi', 2, 25_000], ['Uber', 2, 9_000], [null, 1, 7_000]])
    expect(by('other')).toEqual([[true, 2, 25_000], [false, 3, 16_000]])
    expect(by('who')).toEqual([['Ana', 2, 25_000]]) // case and spaces ignored; only where shown
  })
})
