import type { Account, Transaction } from '@/types/domain'

/**
 * Signed effect of one transaction on one account, in that account's minor units.
 *
 *   income   → +amount on accountId
 *   refund   → +amount on accountId
 *   reimbursement → +amount on accountId (money owed to you, paid back)
 *   expense  → −amount on accountId
 *   transfer → −amount on accountId, +(toAmount ?? amount) on toAccountId
 *
 * A credit card is an account whose balance is negative while there is debt:
 * a purchase (expense) makes it more negative, a payment (transfer in) moves it to zero.
 */
export function effectOnAccount(tx: Transaction, accountId: string): number {
  let delta = 0
  if (tx.accountId === accountId) {
    if (tx.type === 'income' || tx.type === 'refund' || tx.type === 'reimbursement') delta += tx.amount
    else delta -= tx.amount
  }
  if (tx.type === 'transfer' && tx.toAccountId === accountId) {
    delta += tx.toAmount ?? tx.amount
  }
  return delta
}

/**
 * Balance = opening balance + every movement dated on/after the opening date
 * and on/before `asOf` (inclusive). Movements before the opening date are
 * considered already included in the opening balance.
 */
export function accountBalance(account: Account, txs: Transaction[], asOf?: string): number {
  let balance = account.openingBalance
  for (const tx of txs) {
    if (tx.date < account.openingDate) continue
    if (asOf && tx.date > asOf) continue
    balance += effectOnAccount(tx, account.id)
  }
  return balance
}

/** Balances of all accounts in one pass over the transactions. */
export function accountBalances(
  accounts: Account[],
  txs: Transaction[],
  asOf?: string,
): Map<string, number> {
  const byId = new Map(accounts.map((a) => [a.id, a]))
  const out = new Map(accounts.map((a) => [a.id, a.openingBalance]))
  const apply = (id: string | null, delta: number, date: string) => {
    if (!id) return
    const acc = byId.get(id)
    if (!acc || date < acc.openingDate) return
    out.set(id, (out.get(id) ?? 0) + delta)
  }
  for (const tx of txs) {
    if (asOf && tx.date > asOf) continue
    apply(tx.accountId, effectOnAccount(tx, tx.accountId), tx.date)
    if (tx.type === 'transfer' && tx.toAccountId && tx.toAccountId !== tx.accountId) {
      apply(tx.toAccountId, effectOnAccount(tx, tx.toAccountId), tx.date)
    }
  }
  return out
}
