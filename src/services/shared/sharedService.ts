import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { Person, Receivable, ReceivableClosure, Transaction } from '@/types/domain'
import { isValidISODate } from '@/utils/dates'
import { newId, nowISO } from '@/utils/ids'
import { MAX_MINOR } from '@/utils/money'
import { receivableInfo } from './receivables'

/** One person's part of an expense, by existing person id or by a (new or existing) name. */
export const shareInputSchema = z.object({
  personId: z.string().min(1).optional(),
  name: z.string().trim().max(60).optional(),
  amount: z.number().int().positive().max(MAX_MINOR),
})
export type ShareInput = z.input<typeof shareInputSchema>

const paymentsOf = (receivableId: string) => db.transactions.where('receivableId').equals(receivableId).toArray()

/** Finds a person by name (ignoring case and spaces) or creates them. Call inside a transaction that includes db.people. */
async function personFor(share: ShareInput): Promise<Person> {
  if (share.personId) {
    const p = await db.people.get(share.personId)
    if (!p) throw new AppError('err.personName')
    return p
  }
  const name = (share.name ?? '').trim()
  if (!name) throw new AppError('err.personName')
  const key = name.toLocaleLowerCase()
  const found = (await db.people.toArray()).find((p) => p.name.trim().toLocaleLowerCase() === key)
  if (found) return found
  const now = nowISO()
  const p: Person = { id: newId(), name, createdAt: now, updatedAt: now }
  await db.people.add(p)
  return p
}

/**
 * Brings the amounts owed for an expense in line with `shares` (when given) and checks that
 * the expense still fits them. Must run inside the transaction that writes the expense, with
 * db.people, db.receivables and db.transactions in scope.
 *  - Shares only exist on expenses, and together never exceed the expense.
 *  - A share that already received payments can't be removed or set below what was paid,
 *    and the expense's currency can't change under it.
 */
export async function syncShares(tx: Transaction, shares: ShareInput[] | undefined): Promise<void> {
  const existing = await db.receivables.where('transactionId').equals(tx.id).toArray()
  const paidOf = async (r: Receivable) => receivableInfo(r, await paymentsOf(r.id)).paid

  if (shares === undefined) {
    if (!existing.length) return
    if (tx.type !== 'expense') throw new AppError('err.shareOnlyExpense')
    if (existing.reduce((s, r) => s + r.amount, 0) > tx.amount) throw new AppError('err.shareTotal')
    for (const r of existing) {
      if (r.currency !== tx.currency) {
        if ((await paidOf(r)) > 0) throw new AppError('err.shareCurrency')
        await db.receivables.update(r.id, { currency: tx.currency, updatedAt: nowISO() })
      }
    }
    return
  }

  const parsed = z.array(shareInputSchema).max(20).safeParse(shares)
  if (!parsed.success) throw new AppError('err.invalidTx')
  if (parsed.data.length && tx.type !== 'expense') throw new AppError('err.shareOnlyExpense')
  if (parsed.data.reduce((s, x) => s + x.amount, 0) > tx.amount) throw new AppError('err.shareTotal')

  const now = nowISO()
  const keep = new Set<string>()
  for (const share of parsed.data) {
    const person = await personFor(share)
    if (keep.has(person.id)) throw new AppError('err.shareDuplicate')
    keep.add(person.id)
    const current = existing.find((r) => r.personId === person.id)
    if (current) {
      const paid = await paidOf(current)
      if (share.amount < paid) throw new AppError('err.shareHasPayments')
      if (current.currency !== tx.currency && paid > 0) throw new AppError('err.shareCurrency')
      await db.receivables.put({ ...current, amount: share.amount, currency: tx.currency, updatedAt: now })
    } else {
      await db.receivables.add({
        id: newId(),
        transactionId: tx.id,
        personId: person.id,
        amount: share.amount,
        currency: tx.currency,
        closedAs: null,
        closedAt: null,
        createdAt: now,
        updatedAt: now,
      })
    }
  }
  for (const r of existing) {
    if (keep.has(r.personId)) continue
    if ((await paidOf(r)) > 0) throw new AppError('err.shareHasPayments')
    await db.receivables.delete(r.id)
  }
}

const reimbursementSchema = z.object({
  id: z.uuid(),
  receivableId: z.string().min(1),
  amount: z.number().int().positive().max(MAX_MINOR),
  accountId: z.string().min(1),
  date: z.string().refine(isValidISODate),
  notes: z.string().trim().max(1000).default(''),
})
export type ReimbursementInput = z.input<typeof reimbursementSchema>

/**
 * Records money paid back for an amount owed (full or partial, any number of times).
 * It is stored as a `reimbursement` movement into the receiving account: balances go up,
 * but it is never counted as income. Saving again with the same id edits that payment.
 */
export async function recordReimbursement(input: ReimbursementInput): Promise<Transaction> {
  const parsed = reimbursementSchema.safeParse(input)
  if (!parsed.success) throw new AppError('err.invalidTx')
  const data = parsed.data
  return db.transaction('rw', [db.transactions, db.receivables, db.accounts], async () => {
    const r = await db.receivables.get(data.receivableId)
    if (!r) throw new AppError('err.invalidTx')
    if (r.closedAs) throw new AppError('err.receivableClosed')
    const account = await db.accounts.get(data.accountId)
    if (!account) throw new AppError('err.accountMissing')
    if (account.currency !== r.currency) throw new AppError('err.reimbursementCurrency')
    const existing = await db.transactions.get(data.id)
    if (existing && (existing.type !== 'reimbursement' || existing.receivableId !== r.id)) throw new AppError('err.invalidTx')
    if (!account.isActive && existing?.accountId !== account.id) throw new AppError('err.accountInactive')
    const others = (await paymentsOf(r.id)).filter((p) => p.id !== data.id)
    const { outstanding } = receivableInfo(r, others)
    if (data.amount > outstanding) throw new AppError('err.reimbursementTooMuch')
    const now = nowISO()
    const tx: Transaction = {
      id: data.id,
      type: 'reimbursement',
      amount: data.amount,
      currency: account.currency,
      accountId: account.id,
      toAccountId: null,
      toAmount: null,
      categoryId: null,
      date: data.date,
      description: '',
      notes: data.notes,
      refundOfId: null,
      receivableId: r.id,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.transactions.put(tx)
    return tx
  })
}

/** Closes what is still owed: you take it on as your own expense, or you forgive it. */
export async function closeReceivable(id: string, as: ReceivableClosure): Promise<void> {
  await db.transaction('rw', [db.receivables, db.transactions], async () => {
    const r = await db.receivables.get(id)
    if (!r) throw new AppError('err.invalidTx')
    if (r.closedAs) throw new AppError('err.receivableClosed')
    if (receivableInfo(r, await paymentsOf(id)).outstanding <= 0) throw new AppError('err.receivableClosed')
    const now = nowISO()
    await db.receivables.update(id, { closedAs: as, closedAt: now, updatedAt: now })
  })
}

/** Undoes "assume" or "forgive": the remaining amount is owed again. */
export async function reopenReceivable(id: string): Promise<void> {
  await db.receivables.update(id, { closedAs: null, closedAt: null, updatedAt: nowISO() })
}

export async function renamePerson(id: string, name: string): Promise<void> {
  const n = name.trim()
  if (!n || n.length > 60) throw new AppError('err.personName')
  await db.people.update(id, { name: n, updatedAt: nowISO() })
}
