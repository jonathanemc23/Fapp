import type { Account, Transaction } from '@/types/domain'

let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`

export function account(p: Partial<Account> = {}): Account {
  return {
    id: id(),
    name: 'Cuenta',
    type: 'savings',
    currency: 'COP',
    openingBalance: 0,
    openingDate: '2026-01-01',
    isActive: true,
    icon: 'wallet',
    color: '#2563eb',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...p,
  }
}

export function tx(p: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'accountId'>): Transaction {
  return {
    id: id(),
    currency: 'COP',
    toAccountId: null,
    toAmount: null,
    categoryId: 'cat',
    date: '2026-12-05',
    description: '',
    notes: '',
    refundOfId: null,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z',
    ...p,
  }
}
