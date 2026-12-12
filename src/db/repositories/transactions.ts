import { db } from '../database'
import type { Transaction } from '@/types/domain'

export const transactionsRepo = {
  /** All transactions, newest first (date, then creation time). */
  list: async () => {
    const all = await db.transactions.toArray()
    return all.sort((a, b) => (a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date)))
  },
  get: (id: string) => db.transactions.get(id),
  /** put by id: saving the same transaction twice updates it instead of duplicating it. */
  put: (tx: Transaction) => db.transactions.put(tx),
  delete: (id: string) => db.transactions.delete(id),
}
