import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { Transaction, TransactionType } from '@/types/domain'
import { isValidISODate } from '@/utils/dates'
import { nowISO } from '@/utils/ids'
import { MAX_MINOR } from '@/utils/money'
import { cleanAttributes } from '@/services/categories/fields'
import { syncShares, type ShareInput } from '@/services/shared/sharedService'

export const transactionInputSchema = z.object({
  id: z.uuid(),
  type: z.enum(['income', 'expense', 'transfer', 'refund']),
  amount: z.number().int().positive().max(MAX_MINOR),
  accountId: z.string().min(1),
  toAccountId: z.string().nullable().default(null),
  toAmount: z.number().int().positive().max(MAX_MINOR).nullable().default(null),
  categoryId: z.string().nullable().default(null),
  date: z.string().refine(isValidISODate),
  description: z.string().trim().max(120).default(''),
  notes: z.string().trim().max(1000).default(''),
  refundOfId: z.string().nullable().default(null),
  attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
})

export type TransactionInput = z.input<typeof transactionInputSchema>

const CATEGORY_KIND: Record<TransactionType, 'income' | 'expense' | null> = {
  income: 'income',
  expense: 'expense',
  refund: 'expense',
  transfer: null,
  reimbursement: null,
}

/**
 * Creates or updates a transaction. Validation and the write happen inside one
 * IndexedDB transaction, so either everything is stored or nothing is.
 * The id comes from the caller (generated when the form opens): saving twice
 * with the same id updates the record instead of creating a duplicate.
 */
export async function saveTransaction(input: TransactionInput, opts: { shares?: ShareInput[] } = {}): Promise<Transaction> {
  const parsed = transactionInputSchema.safeParse(input)
  if (!parsed.success) throw new AppError('err.invalidTx')
  const data = parsed.data

  return db.transaction('rw', [db.transactions, db.accounts, db.categories, db.people, db.receivables], async () => {
    const existing = await db.transactions.get(data.id)
    if (existing?.type === 'reimbursement') throw new AppError('err.invalidTx')
    const account = await db.accounts.get(data.accountId)
    if (!account) throw new AppError('err.accountMissing')
    if (!account.isActive && existing?.accountId !== account.id)
      throw new AppError('err.accountInactive')

    const kind = CATEGORY_KIND[data.type]
    let toAccountId: string | null = null
    let toAmount: number | null = null
    let categoryId: string | null = null
    let attributes: Record<string, string | number | boolean> | undefined

    if (kind) {
      if (!data.categoryId) throw new AppError('err.categoryRequired')
      const category = await db.categories.get(data.categoryId)
      if (!category) throw new AppError('err.categoryMissing')
      if (category.kind !== kind) throw new AppError('err.categoryKind')
      categoryId = category.id
      const parent = category.parentId ? await db.categories.get(category.parentId) : undefined
      const fields = [...(parent?.fields ?? []), ...(category.fields ?? [])]
      const cleaned = cleanAttributes(fields, data.attributes)
      if (!cleaned.ok) throw new AppError(cleaned.field.required ? 'err.fieldRequired' : 'err.fieldInvalid')
      // Keep values of fields that were removed from the category since (only when the category is unchanged).
      const kept: Record<string, string | number | boolean> = {}
      if (existing?.attributes && existing.categoryId === category.id)
        for (const [k, v] of Object.entries(existing.attributes)) if (!fields.some((f) => f.id === k)) kept[k] = v
      const merged = { ...kept, ...cleaned.value }
      if (Object.keys(merged).length) attributes = merged
    } else {
      if (!data.toAccountId || data.toAccountId === data.accountId)
        throw new AppError('err.transferTarget')
      const target = await db.accounts.get(data.toAccountId)
      if (!target) throw new AppError('err.accountMissing')
      toAccountId = target.id
      toAmount = target.currency === account.currency ? data.amount : data.toAmount
      if (toAmount === null) throw new AppError('err.toAmountRequired')
    }

    const now = nowISO()
    const tx: Transaction = {
      id: data.id,
      type: data.type,
      amount: data.amount,
      currency: account.currency,
      accountId: account.id,
      toAccountId,
      toAmount,
      categoryId,
      date: data.date,
      description: data.description,
      notes: data.notes,
      refundOfId: data.type === 'refund' ? data.refundOfId : null,
      ...(attributes ? { attributes } : {}),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.transactions.put(tx)
    // Shares are checked against the saved expense in the same transaction: all or nothing.
    await syncShares(tx, opts.shares)
    return tx
  })
}

/**
 * Deletes a movement. An expense whose shares already received payments can't be deleted
 * (the payments must stay traceable to it); otherwise its shares go with it.
 * Deleting a reimbursement makes that amount owed again.
 */
export async function deleteTransaction(id: string): Promise<void> {
  await db.transaction('rw', [db.transactions, db.receivables], async () => {
    const shares = await db.receivables.where('transactionId').equals(id).toArray()
    for (const r of shares) {
      if ((await db.transactions.where('receivableId').equals(r.id).count()) > 0) throw new AppError('err.hasReimbursements')
    }
    await db.receivables.bulkDelete(shares.map((r) => r.id))
    await db.transactions.delete(id)
  })
}
