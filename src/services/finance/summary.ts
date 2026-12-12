import type { Account, Category, CurrencyCode, ExchangeRate, Transaction } from '@/types/domain'
import type { DateRange } from '@/utils/dates'
import { monthKey, monthsBetween } from '@/utils/dates'
import { accountBalances } from './balances'
import { convertMinor } from './currency'

/** Totals carry how many amounts could not be converted, so the UI can warn instead of guessing. */
export interface Converted {
  unconverted: number
}

export interface PeriodTotals extends Converted {
  income: number
  /** Expenses minus refunds. */
  expenses: number
  /** income − expenses. Transfers never count. */
  net: number
  /** net / income, or null when there is no income. */
  savingsRate: number | null
}

const inRange = (date: string, r: DateRange) => date >= r.start && date <= r.end

/** Income, expenses and net cash flow for a period, in the primary currency. */
export function periodTotals(
  txs: Transaction[],
  range: DateRange,
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
): PeriodTotals {
  let income = 0
  let expenses = 0
  let unconverted = 0
  for (const tx of txs) {
    // Transfers and reimbursements move or recover money; they are neither income nor expenses.
    if (tx.type === 'transfer' || tx.type === 'reimbursement' || !inRange(tx.date, range)) continue
    const v = convertMinor(tx.amount, tx.currency, primary, rates, tx.date)
    if (v === null) {
      unconverted++
      continue
    }
    if (tx.type === 'income') income += v
    else if (tx.type === 'expense') expenses += v
    else if (tx.type === 'refund') expenses -= v
  }
  const net = income - expenses
  return { income, expenses, net, savingsRate: income > 0 ? net / income : null, unconverted }
}

export interface CategoryAmount {
  categoryId: string
  amount: number
}

/**
 * Expenses per category for a period (refunds subtract from their category),
 * sorted from largest to smallest. Categories netting to ≤ 0 are left out.
 */
export function spendingByCategory(
  txs: Transaction[],
  range: DateRange,
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
): CategoryAmount[] {
  const sums = new Map<string, number>()
  for (const tx of txs) {
    if ((tx.type !== 'expense' && tx.type !== 'refund') || !inRange(tx.date, range)) continue
    const v = convertMinor(tx.amount, tx.currency, primary, rates, tx.date)
    if (v === null) continue
    const key = tx.categoryId ?? 'uncategorized'
    sums.set(key, (sums.get(key) ?? 0) + (tx.type === 'expense' ? v : -v))
  }
  return [...sums.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount)
}

/** Income per category (same rules as spending). */
export function incomeByCategory(
  txs: Transaction[],
  range: DateRange,
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
): CategoryAmount[] {
  const sums = new Map<string, number>()
  for (const tx of txs) {
    if (tx.type !== 'income' || !inRange(tx.date, range)) continue
    const v = convertMinor(tx.amount, tx.currency, primary, rates, tx.date)
    if (v === null) continue
    const key = tx.categoryId ?? 'uncategorized'
    sums.set(key, (sums.get(key) ?? 0) + v)
  }
  return [...sums.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount)
}

export interface MonthPoint {
  month: string
  income: number
  expenses: number
  net: number
}

/** One point per month in the range (months without movements are 0, not skipped). */
export function monthlySeries(
  txs: Transaction[],
  range: DateRange,
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
): MonthPoint[] {
  const months = monthsBetween(range.start, range.end)
  const map = new Map(months.map((m) => [m, { month: m, income: 0, expenses: 0, net: 0 }]))
  for (const tx of txs) {
    // Transfers and reimbursements move or recover money; they are neither income nor expenses.
    if (tx.type === 'transfer' || tx.type === 'reimbursement' || !inRange(tx.date, range)) continue
    const p = map.get(monthKey(tx.date))
    if (!p) continue
    const v = convertMinor(tx.amount, tx.currency, primary, rates, tx.date)
    if (v === null) continue
    if (tx.type === 'income') p.income += v
    else if (tx.type === 'expense') p.expenses += v
    else if (tx.type === 'refund') p.expenses -= v
  }
  for (const p of map.values()) p.net = p.income - p.expenses
  return months.map((m) => map.get(m)!)
}

export interface Position extends Converted {
  /** Sum of active cash, checking, savings, wallet and other account balances. */
  available: number
  /** Positive balances of non-credit-card accounts. */
  assets: number
  /** Credit card debt plus any overdrawn account. */
  liabilities: number
  netWorth: number
}

/** Financial position as of a date (inclusive), in the primary currency, using the latest rates. */
export function financialPosition(
  accounts: Account[],
  txs: Transaction[],
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
  asOf?: string,
): Position {
  const balances = accountBalances(accounts, txs, asOf)
  let available = 0
  let assets = 0
  let liabilities = 0
  let unconverted = 0
  for (const acc of accounts) {
    const raw = balances.get(acc.id) ?? 0
    if (raw === 0) continue
    const v = convertMinor(raw, acc.currency, primary, rates, asOf)
    if (v === null) {
      unconverted++
      continue
    }
    if (acc.type === 'credit_card') {
      if (v < 0) liabilities += -v
      else assets += v
      continue
    }
    if (acc.isActive) available += v
    if (v >= 0) assets += v
    else liabilities += -v
  }
  return { available, assets, liabilities, netWorth: assets - liabilities, unconverted }
}

/**
 * Rolls subcategory amounts up into their main category (one level), so a
 * main category shows its own spending plus all of its subcategories'.
 */
export function rollUpToParent(items: CategoryAmount[], categories: Map<string, Category>): CategoryAmount[] {
  const sums = new Map<string, number>()
  for (const i of items) {
    const parentId = categories.get(i.categoryId)?.parentId ?? i.categoryId
    sums.set(parentId, (sums.get(parentId) ?? 0) + i.amount)
  }
  return [...sums.entries()]
    .filter(([, amount]) => amount > 0)
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount)
}

/** The part of `items` that belongs to one main category: its subcategories plus the amount booked on the parent itself. */
export function breakdownForParent(items: CategoryAmount[], parentId: string, categories: Map<string, Category>): CategoryAmount[] {
  return items
    .filter((i) => i.categoryId === parentId || categories.get(i.categoryId)?.parentId === parentId)
    .sort((a, b) => b.amount - a.amount)
}
