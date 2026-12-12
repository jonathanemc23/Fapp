import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { RecurringRule, Transaction } from '@/types/domain'
import { isValidISODate, todayISO } from '@/utils/dates'
import { newId, nowISO } from '@/utils/ids'
import { MAX_MINOR } from '@/utils/money'
import { dueDates } from './schedule'

const ruleSchema = z.object({
  id: z.uuid(),
  template: z.object({
    type: z.enum(['expense', 'income', 'transfer']),
    amount: z.number().int().positive().max(MAX_MINOR),
    accountId: z.string().min(1),
    toAccountId: z.string().nullable().default(null),
    toAmount: z.number().int().positive().max(MAX_MINOR).nullable().default(null),
    categoryId: z.string().nullable().default(null),
    description: z.string().trim().max(120).default(''),
    notes: z.string().trim().max(1000).default(''),
    attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  }),
  frequency: z.enum(['weekly', 'monthly', 'yearly']),
  interval: z.number().int().min(1).max(12).default(1),
  startDate: z.string().refine(isValidISODate),
  endDate: z.string().refine(isValidISODate).nullable().default(null),
  isActive: z.boolean().default(true),
})
export type RuleInput = z.input<typeof ruleSchema>

/** Checks that the rule can still produce a valid movement; returns an error key or null. */
async function problemWith(t: RecurringRule['template']): Promise<string | null> {
  const acc = await db.accounts.get(t.accountId)
  if (!acc) return 'err.accountMissing'
  if (!acc.isActive) return 'err.accountInactive'
  if (t.type === 'transfer') {
    const to = t.toAccountId ? await db.accounts.get(t.toAccountId) : undefined
    if (!to || to.id === acc.id) return 'err.transferTarget'
    if (to.currency !== acc.currency && !t.toAmount) return 'err.toAmountRequired'
    return null
  }
  const cat = t.categoryId ? await db.categories.get(t.categoryId) : undefined
  if (!cat) return 'err.categoryMissing'
  if (cat.kind !== t.type) return 'err.categoryKind'
  return null
}

/** Creates or updates a rule. Editing never touches movements already recorded. */
export async function saveRule(input: RuleInput): Promise<RecurringRule> {
  const parsed = ruleSchema.safeParse(input)
  if (!parsed.success) throw new AppError('err.invalidTx')
  const d = parsed.data
  if (d.endDate && d.endDate < d.startDate) throw new AppError('err.recurringEnd')
  return db.transaction('rw', [db.recurring, db.accounts, db.categories], async () => {
    const problem = await problemWith(d.template)
    if (problem) throw new AppError(problem as never)
    const existing = await db.recurring.get(d.id)
    const now = nowISO()
    // Moving the start of an existing rule restarts its schedule from the new date,
    // without repeating dates it already handled.
    const rule: RecurringRule = {
      ...d,
      lastRunDate: existing?.lastRunDate ?? null,
      lastError: null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.recurring.put(rule)
    return rule
  })
}

export async function setRuleActive(id: string, isActive: boolean): Promise<void> {
  await db.recurring.update(id, { isActive, lastError: null, updatedAt: nowISO() })
}

/** Stops the rule for good. Movements it already recorded stay. */
export async function deleteRule(id: string): Promise<void> {
  await db.recurring.delete(id)
}

/**
 * Records every due date up to today that wasn't handled yet, for all active rules.
 * Each rule runs in one transaction that re-reads it first, so two open tabs (or a
 * double call) can't record the same date twice. A deleted occurrence is never
 * re-created, because progress is kept on the rule, not inferred from transactions.
 * If a rule can't run (e.g. its account was deactivated) it stops and shows the error.
 */
export async function runDueRules(today = todayISO()): Promise<number> {
  let created = 0
  const ids = (await db.recurring.toArray()).filter((r) => r.isActive).map((r) => r.id)
  for (const id of ids) {
    created += await db.transaction('rw', [db.recurring, db.transactions, db.accounts, db.categories], async () => {
      const rule = await db.recurring.get(id)
      if (!rule || !rule.isActive) return 0
      const dates = dueDates(rule, rule.lastRunDate, today)
      if (!dates.length) return 0
      const problem = await problemWith(rule.template)
      if (problem) {
        await db.recurring.update(id, { lastError: problem, updatedAt: nowISO() })
        return 0
      }
      const acc = (await db.accounts.get(rule.template.accountId))!
      const to = rule.template.toAccountId ? await db.accounts.get(rule.template.toAccountId) : undefined
      const now = nowISO()
      const t = rule.template
      const txs: Transaction[] = dates.map((date) => ({
        id: newId(),
        type: t.type,
        amount: t.amount,
        currency: acc.currency,
        accountId: acc.id,
        toAccountId: t.type === 'transfer' ? to!.id : null,
        toAmount: t.type === 'transfer' ? (to!.currency === acc.currency ? t.amount : t.toAmount) : null,
        categoryId: t.type === 'transfer' ? null : t.categoryId,
        date,
        description: t.description,
        notes: t.notes,
        refundOfId: null,
        ...(t.attributes && t.type !== 'transfer' ? { attributes: t.attributes } : {}),
        recurringId: rule.id,
        createdAt: now,
        updatedAt: now,
      }))
      await db.transactions.bulkAdd(txs)
      await db.recurring.update(id, { lastRunDate: dates[dates.length - 1], lastError: null, updatedAt: now })
      return txs.length
    })
  }
  return created
}
