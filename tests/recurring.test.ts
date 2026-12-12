import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import { saveAccount } from '@/services/accounts/accountService'
import { deleteRule, runDueRules, saveRule, setRuleActive } from '@/services/recurring/recurringService'
import { dueDates, nextDue, occurrence } from '@/services/recurring/schedule'
import { deleteTransaction } from '@/services/transactions/transactionService'

describe('schedule', () => {
  it('keeps the day of the month, clamped to short months', () => {
    expect([0, 1, 2, 3].map((n) => occurrence('2026-01-31', 'monthly', 1, n))).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30'])
    expect(occurrence('2028-02-29', 'yearly', 1, 1)).toBe('2029-02-28')
    expect(occurrence('2026-12-12', 'weekly', 2, 1)).toBe('2026-12-26')
  })
  it('lists due dates after the last run, up to today and the end date', () => {
    const r = { startDate: '2026-10-12', frequency: 'monthly' as const, interval: 1, endDate: null }
    expect(dueDates(r, null, '2026-12-12')).toEqual(['2026-10-12', '2026-11-12', '2026-12-12'])
    expect(dueDates(r, '2026-11-12', '2026-12-11')).toEqual([])
    expect(dueDates({ ...r, endDate: '2026-11-30' }, null, '2027-03-01')).toEqual(['2026-10-12', '2026-11-12'])
    expect(nextDue(r, '2026-12-12')).toBe('2027-01-12')
  })
})

describe('recurring rules', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  async function setup() {
    const acc = await saveAccount({ id: crypto.randomUUID(), name: 'Visa', type: 'credit_card', currency: 'COP', openingBalance: 0, openingDate: '2026-01-01', icon: 'credit-card', color: '#2563eb' })
    const subs = (await db.categories.toArray()).find((c) => c.systemKey === 'subscriptions')!
    return { acc, subs }
  }

  it('records each due date once, never re-creates a deleted one, and starts in the future when asked', async () => {
    const { acc, subs } = await setup()
    const rule = await saveRule({
      id: crypto.randomUUID(),
      template: { type: 'expense', amount: 44_900, accountId: acc.id, categoryId: subs.id, description: 'Netflix' },
      frequency: 'monthly',
      startDate: '2027-01-12',
    })
    expect(await runDueRules('2026-12-12')).toBe(0) // starts next month: nothing yet
    expect(await runDueRules('2027-01-12')).toBe(1)
    expect(await runDueRules('2027-01-12')).toBe(0) // idempotent
    expect(await runDueRules('2027-03-20')).toBe(2) // Feb 12 and Mar 12 after a gap
    const txs = await db.transactions.toArray()
    expect(txs.map((t) => t.date).sort()).toEqual(['2027-01-12', '2027-02-12', '2027-03-12'])
    expect(txs.every((t) => t.recurringId === rule.id && t.amount === 44_900 && t.categoryId === subs.id)).toBe(true)
    await deleteTransaction(txs[0].id)
    expect(await runDueRules('2027-03-20')).toBe(0)
    // Paused rules don't run; resuming catches up.
    await setRuleActive(rule.id, false)
    expect(await runDueRules('2027-04-12')).toBe(0)
    await setRuleActive(rule.id, true)
    expect(await runDueRules('2027-04-12')).toBe(1)
    // Deleting the rule keeps history.
    await deleteRule(rule.id)
    expect(await runDueRules('2027-06-12')).toBe(0)
    expect(await db.transactions.count()).toBe(3)
  })

  it('stops with an error instead of guessing when the account is gone', async () => {
    const { acc, subs } = await setup()
    const rule = await saveRule({ id: crypto.randomUUID(), template: { type: 'expense', amount: 10_000, accountId: acc.id, categoryId: subs.id }, frequency: 'monthly', startDate: '2026-12-01' })
    await db.accounts.update(acc.id, { isActive: false })
    expect(await runDueRules('2026-12-12')).toBe(0)
    expect((await db.recurring.get(rule.id))?.lastError).toBe('err.accountInactive')
    await expect(saveRule({ ...rule, endDate: '2026-11-01' })).rejects.toBeInstanceOf(AppError)
  })
})
