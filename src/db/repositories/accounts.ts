import { db } from '../database'
import type { Account } from '@/types/domain'

export const accountsRepo = {
  /** Accounts in creation order. */
  list: async () => (await db.accounts.toArray()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  get: (id: string) => db.accounts.get(id),
  put: (account: Account) => db.accounts.put(account),
  delete: (id: string) => db.accounts.delete(id),
  countTransactions: async (id: string) =>
    (await db.transactions.where('accountId').equals(id).count()) +
    (await db.transactions.where('toAccountId').equals(id).count()),
}
