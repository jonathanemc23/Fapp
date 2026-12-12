import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from '@/db/database'
import { accountsRepo, categoriesRepo, transactionsRepo } from '@/db/repositories'
import { accountBalances } from '@/services/finance'
import { withOwnShare } from '@/services/shared/receivables'
import type { Account, Category, ExchangeRate, Transaction } from '@/types/domain'

/**
 * Live queries: components re-render automatically whenever the underlying
 * IndexedDB tables change (in this tab or another one). `undefined` = still loading.
 */
export function useAccounts(): Account[] | undefined {
  return useLiveQuery(() => accountsRepo.list(), [])
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(() => categoriesRepo.list(), [])
}

export function useTransactions(): Transaction[] | undefined {
  return useLiveQuery(() => transactionsRepo.list(), [])
}

export function useExchangeRates(): ExchangeRate[] | undefined {
  return useLiveQuery(() => db.exchangeRates.toArray(), [])
}

export function useBalances(accounts?: Account[], txs?: Transaction[]) {
  return useMemo(() => (accounts && txs ? accountBalances(accounts, txs) : undefined), [accounts, txs])
}

export function useCategoryMap(categories?: Category[]) {
  return useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])
}

export function useAccountMap(accounts?: Account[]) {
  return useMemo(() => new Map((accounts ?? []).map((a) => [a.id, a])), [accounts])
}

export function usePeople() {
  return useLiveQuery(() => db.people.orderBy('name').toArray(), [])
}

export function useReceivables() {
  return useLiveQuery(() => db.receivables.toArray(), [])
}

/**
 * Transactions as reports should count them: shared expenses reduced to your own share.
 * Use the raw list (useTransactions) for balances and the activity list.
 */
export function useReportTransactions(txs?: Transaction[]) {
  const receivables = useReceivables()
  return useMemo(() => (txs && receivables ? withOwnShare(txs, receivables) : undefined), [txs, receivables])
}
