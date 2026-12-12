import type { Receivable, Transaction } from '@/types/domain'

export type ReceivableState = 'open' | 'partial' | 'paid' | 'assumed' | 'forgiven'

export interface ReceivableInfo {
  receivable: Receivable
  /** Reimbursements received so far, oldest first. */
  payments: Transaction[]
  paid: number
  /** Still expected; 0 once paid or closed. */
  outstanding: number
  /** The part you took on as your own expense or forgave (0 unless closed). */
  closedAmount: number
  state: ReceivableState
}

export function paymentsByReceivable(txs: Transaction[]): Map<string, Transaction[]> {
  const out = new Map<string, Transaction[]>()
  for (const tx of txs) {
    if (tx.type !== 'reimbursement' || !tx.receivableId) continue
    const list = out.get(tx.receivableId) ?? []
    list.push(tx)
    out.set(tx.receivableId, list)
  }
  for (const list of out.values()) list.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
  return out
}

/** Status is always derived from the payments, so it can never drift from them. */
export function receivableInfo(r: Receivable, payments: Transaction[] = []): ReceivableInfo {
  const paid = payments.reduce((s, p) => s + p.amount, 0)
  const rest = Math.max(0, r.amount - paid)
  if (paid >= r.amount) return { receivable: r, payments, paid, outstanding: 0, closedAmount: 0, state: 'paid' }
  if (r.closedAs) return { receivable: r, payments, paid, outstanding: 0, closedAmount: rest, state: r.closedAs }
  return { receivable: r, payments, paid, outstanding: rest, closedAmount: 0, state: paid > 0 ? 'partial' : 'open' }
}

export function receivableInfos(receivables: Receivable[], txs: Transaction[]): ReceivableInfo[] {
  const pays = paymentsByReceivable(txs)
  return receivables.map((r) => receivableInfo(r, pays.get(r.id)))
}

/**
 * Per expense, the part that is not yours: what others still owe plus what they paid back.
 * An amount you assumed or forgave becomes yours again.
 */
export function othersShareByTx(receivables: Receivable[], txs: Transaction[]): Map<string, number> {
  const out = new Map<string, number>()
  for (const i of receivableInfos(receivables, txs)) {
    const others = i.receivable.amount - i.closedAmount
    out.set(i.receivable.transactionId, (out.get(i.receivable.transactionId) ?? 0) + others)
  }
  return out
}

/**
 * The transactions as reports should see them: each shared expense counts only your share,
 * in its original category, date and fields. Stored records are never changed.
 */
export function withOwnShare(txs: Transaction[], receivables: Receivable[]): Transaction[] {
  if (!receivables.length) return txs
  const others = othersShareByTx(receivables, txs)
  return txs.map((tx) => {
    const o = tx.type === 'expense' ? others.get(tx.id) : undefined
    return o ? { ...tx, amount: Math.max(0, tx.amount - o) } : tx
  })
}
