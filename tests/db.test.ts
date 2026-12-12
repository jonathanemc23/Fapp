import { beforeEach, describe, expect, it } from 'vitest'
import { db, FappDB } from '@/db/database'
import { transactionsRepo } from '@/db/repositories'
import { deleteAccount, saveAccount } from '@/services/accounts/accountService'
import { saveTransaction } from '@/services/transactions/transactionService'
import { buildBackup } from '@/services/backup/exportJson'
import { AppError } from '@/db/errors'
import Dexie from 'dexie'
import { SCHEMA_V1 } from '@/db/schema'

async function reset() {
  await db.delete()
  await db.open()
}

async function setup() {
  const acc = await saveAccount({
    id: crypto.randomUUID(),
    name: 'Bancolombia',
    type: 'savings',
    currency: 'COP',
    openingBalance: 1_000_000,
    openingDate: '2026-12-01',
    icon: 'landmark',
    color: '#2563eb',
  })
  const cats = await db.categories.toArray()
  return {
    acc,
    food: cats.find((c) => c.name === 'Alimentación')!,
    salary: cats.find((c) => c.name === 'Salario')!,
  }
}

describe('database', () => {
  beforeEach(reset)

  it('seeds default categories once, each with a systemKey', async () => {
    const cats = await db.categories.toArray()
    expect(cats.filter((c) => c.kind === 'expense')).toHaveLength(11)
    expect(cats.filter((c) => c.kind === 'income')).toHaveLength(5)
    expect(cats.every((c) => typeof c.systemKey === 'string')).toBe(true)
  })

  it('migrates a v1 database to v2 without losing data', async () => {
    const name = 'fapp-migration-test'
    const v1 = new Dexie(name)
    v1.version(1).stores(SCHEMA_V1)
    await v1.open()
    await v1.table('categories').bulkAdd([
      { id: 'a', name: 'Alimentación', kind: 'expense', icon: 'utensils', color: '#f97316', isActive: true, sortOrder: 0, createdAt: '', updatedAt: '' },
      { id: 'b', name: 'Mascotas', kind: 'expense', icon: 'dog', color: '#000000', isActive: true, sortOrder: 1, createdAt: '', updatedAt: '' },
      { id: 'c', name: 'Salario', kind: 'income', icon: 'briefcase', color: '#16a34a', isActive: true, sortOrder: 0, createdAt: '', updatedAt: '' },
    ])
    await v1.table('transactions').add({ id: 't', type: 'expense', amount: 1000, accountId: 'x', date: '2026-12-01' })
    v1.close()

    const v2 = new FappDB(name)
    await v2.open()
    expect(v2.verno).toBe(2)
    const cats = await v2.categories.toArray()
    expect(cats.find((c) => c.id === 'a')?.systemKey).toBe('food')
    expect(cats.find((c) => c.id === 'b')?.systemKey).toBeNull()
    expect(cats.find((c) => c.id === 'c')?.systemKey).toBe('salary')
    expect(cats).toHaveLength(3) // populate does not run on upgrade
    expect(await v2.transactions.count()).toBe(1)
    v2.close()
    await Dexie.delete(name)
  })

  it('persists data across closing and reopening the database', async () => {
    const { acc, food } = await setup()
    await saveTransaction({ id: crypto.randomUUID(), type: 'expense', amount: 45_000, accountId: acc.id, categoryId: food.id, date: '2026-12-10', description: 'Mercado' })
    db.close()
    const reopened = new FappDB('fapp')
    await reopened.open()
    expect(await reopened.transactions.count()).toBe(1)
    expect((await reopened.transactions.toArray())[0]).toMatchObject({ amount: 45_000, currency: 'COP', description: 'Mercado' })
    reopened.close()
    await db.open()
  })

  it('does not duplicate when the same transaction is saved twice', async () => {
    const { acc, food } = await setup()
    const id = crypto.randomUUID()
    const input = { id, type: 'expense' as const, amount: 10_000, accountId: acc.id, categoryId: food.id, date: '2026-12-10' }
    await Promise.all([saveTransaction(input), saveTransaction(input)])
    expect(await db.transactions.count()).toBe(1)
  })

  it('keeps createdAt and updates fields when editing', async () => {
    const { acc, food } = await setup()
    const id = crypto.randomUUID()
    const first = await saveTransaction({ id, type: 'expense', amount: 10_000, accountId: acc.id, categoryId: food.id, date: '2026-12-10' })
    const second = await saveTransaction({ id, type: 'expense', amount: 12_000, accountId: acc.id, categoryId: food.id, date: '2026-12-11' })
    expect(second.createdAt).toBe(first.createdAt)
    expect((await transactionsRepo.get(id))?.amount).toBe(12_000)
  })

  it('rejects invalid transactions without writing anything', async () => {
    const { acc, food, salary } = await setup()
    const bad = [
      { amount: 0, categoryId: food.id },
      { amount: -5, categoryId: food.id },
      { amount: 10.5, categoryId: food.id },
      { amount: 100, categoryId: salary.id }, // income category on an expense
      { amount: 100, categoryId: null },
      { amount: 100, categoryId: food.id, date: '2026-02-30' },
    ]
    for (const b of bad) {
      await expect(
        saveTransaction({ id: crypto.randomUUID(), type: 'expense', accountId: acc.id, date: '2026-12-10', ...b }),
      ).rejects.toBeInstanceOf(AppError)
    }
    expect(await db.transactions.count()).toBe(0)
  })

  it('takes the currency from the account', async () => {
    const usd = await saveAccount({ id: crypto.randomUUID(), name: 'USD', type: 'savings', currency: 'USD', openingBalance: 0, openingDate: '2026-12-01', icon: 'wallet', color: '#000000' })
    const { food } = await setup()
    const t = await saveTransaction({ id: crypto.randomUUID(), type: 'expense', amount: 999, accountId: usd.id, categoryId: food.id, date: '2026-12-10' })
    expect(t.currency).toBe('USD')
  })

  it('refuses to delete an account that has movements', async () => {
    const { acc, food } = await setup()
    await saveTransaction({ id: crypto.randomUUID(), type: 'expense', amount: 1, accountId: acc.id, categoryId: food.id, date: '2026-12-10' })
    await expect(deleteAccount(acc.id)).rejects.toBeInstanceOf(AppError)
    expect(await db.accounts.count()).toBe(1)
  })

  it('exports every table in the JSON backup', async () => {
    const { acc, salary } = await setup()
    await saveTransaction({ id: crypto.randomUUID(), type: 'income', amount: 5_000_000, accountId: acc.id, categoryId: salary.id, date: '2026-12-01' })
    const b = await buildBackup()
    expect(b.format).toBe('fapp-backup')
    expect(b.schemaVersion).toBe(2)
    expect(b.data.accounts).toHaveLength(1)
    expect(b.data.transactions).toHaveLength(1)
    expect(b.data.categories).toHaveLength(16)
    expect(JSON.parse(JSON.stringify(b))).toEqual(b)
  })
})
