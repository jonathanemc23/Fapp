import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { Transaction, TransactionType } from '@/types/domain'
import { isValidISODate } from '@/utils/dates'
import { nowISO } from '@/utils/ids'
import { MAX_MINOR } from '@/utils/money'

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
})

export type TransactionInput = z.input<typeof transactionInputSchema>

const CATEGORY_KIND: Record<TransactionType, 'income' | 'expense' | null> = {
  income: 'income',
  expense: 'expense',
  refund: 'expense',
  transfer: null,
}

/**
 * Creates or updates a transaction. Validation and the write happen inside one
 * IndexedDB transaction, so either everything is stored or nothing is.
 * The id comes from the caller (generated when the form opens): saving twice
 * with the same id updates the record instead of creating a duplicate.
 */
export async function saveTransaction(input: TransactionInput): Promise<Transaction> {
  const parsed = transactionInputSchema.safeParse(input)
  if (!parsed.success) throw new AppError('Revisa el monto, la fecha y los campos obligatorios.', 'invalid_input')
  const data = parsed.data

  return db.transaction('rw', db.transactions, db.accounts, db.categories, async () => {
    const existing = await db.transactions.get(data.id)
    const account = await db.accounts.get(data.accountId)
    if (!account) throw new AppError('La cuenta seleccionada no existe.', 'account_missing')
    if (!account.isActive && existing?.accountId !== account.id)
      throw new AppError('La cuenta seleccionada está inactiva.', 'account_inactive')

    const kind = CATEGORY_KIND[data.type]
    let toAccountId: string | null = null
    let toAmount: number | null = null
    let categoryId: string | null = null

    if (kind) {
      if (!data.categoryId) throw new AppError('Elige una categoría.', 'category_required')
      const category = await db.categories.get(data.categoryId)
      if (!category) throw new AppError('La categoría seleccionada no existe.', 'category_missing')
      if (category.kind !== kind) throw new AppError('La categoría no corresponde al tipo de movimiento.', 'category_kind')
      categoryId = category.id
    } else {
      if (!data.toAccountId || data.toAccountId === data.accountId)
        throw new AppError('Elige una cuenta de destino distinta.', 'transfer_target')
      const target = await db.accounts.get(data.toAccountId)
      if (!target) throw new AppError('La cuenta de destino no existe.', 'account_missing')
      toAccountId = target.id
      toAmount = target.currency === account.currency ? data.amount : data.toAmount
      if (toAmount === null) throw new AppError('Indica el monto recibido en la cuenta de destino.', 'to_amount_required')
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
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.transactions.put(tx)
    return tx
  })
}

export async function deleteTransaction(id: string): Promise<void> {
  await db.transactions.delete(id)
}
