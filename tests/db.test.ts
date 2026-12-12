import { beforeEach, describe, expect, it } from 'vitest'
import { db, FappDB } from '@/db/database'
import { transactionsRepo } from '@/db/repositories'
import { deleteAccount, saveAccount } from '@/services/accounts/accountService'
import { saveTransaction } from '@/services/transactions/transactionService'
import { buildBackup } from '@/services/backup/exportJson'
import { AppError } from '@/db/errors'
import { deleteCategory, reorderCategories, saveCategory } from '@/services/categories/categoryService'
import Dexie from 'dexie'
import { SCHEMA_V1, SCHEMA_V3 } from '@/db/schema'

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
    const mains = cats.filter((c) => !c.parentId)
    expect(mains.filter((c) => c.kind === 'expense')).toHaveLength(11)
    expect(mains.filter((c) => c.kind === 'income')).toHaveLength(5)
    expect(cats.every((c) => typeof c.systemKey === 'string')).toBe(true)
    const food = mains.find((c) => c.systemKey === 'food')!
    const subs = cats.filter((c) => c.parentId === food.id).sort((a, b) => a.sortOrder - b.sortOrder)
    expect(subs.map((c) => c.systemKey)).toEqual(['groceries', 'restaurants', 'coffee_snacks', 'delivery'])
    expect(subs.every((c) => c.kind === 'expense' && c.color === food.color)).toBe(true)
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

    const v3 = new FappDB(name)
    await v3.open()
    expect(v3.verno).toBe(7)
    const cats = await v3.categories.toArray()
    const byId = (id: string) => cats.find((c) => c.id === id)
    expect(byId('a')).toMatchObject({ systemKey: 'food', parentId: null, name: 'Alimentación' })
    expect(byId('b')).toMatchObject({ systemKey: null, parentId: null, name: 'Mascotas' })
    expect(byId('c')).toMatchObject({ systemKey: 'salary', parentId: null })
    // Built-in mains get their default subcategories; custom ones get none.
    expect(cats.filter((c) => c.parentId === 'a')).toHaveLength(4)
    expect(cats.filter((c) => c.parentId === 'b')).toHaveLength(0)
    expect(cats.filter((c) => c.parentId === 'c').map((c) => c.systemKey)).toEqual(['bonus'])
    expect(cats).toHaveLength(3 + 4 + 1)
    expect(await v3.transactions.get('t')).toMatchObject({ amount: 1000 })
    v3.close()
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

  it('migrates v3 → v4: new icons only where untouched, adds new default subcategories', async () => {
    const name = 'fapp-v4-test'
    const old = new Dexie(name)
    old.version(3).stores(SCHEMA_V3)
    await old.open()
    const base = { kind: 'expense', color: '#0ea5e9', isActive: true, createdAt: '', updatedAt: '' }
    await old.table('categories').bulkAdd([
      { ...base, id: 'tr', name: 'Transporte', systemKey: 'transport', parentId: null, icon: 'car', sortOrder: 0 },
      { ...base, id: 'taxi', name: 'Taxi y apps', systemKey: 'taxi_apps', parentId: 'tr', icon: 'car', sortOrder: 0 },
      { ...base, id: 'fuel', name: 'Gasolina', systemKey: 'fuel', parentId: 'tr', icon: 'fuel', sortOrder: 1 },
      { ...base, id: 'bus', name: 'Bus', systemKey: 'public_transport', parentId: 'tr', icon: 'plane', sortOrder: 2 },
    ])
    old.close()
    const db4 = new FappDB(name)
    await db4.open()
    const cats = await db4.categories.toArray()
    const get = (id: string) => cats.find((c) => c.id === id)!
    expect(get('taxi').icon).toBe('map-pinned') // default icon upgraded
    expect(get('taxi').fields?.map((f) => f.key)).toEqual(['ride_provider', 'ride_vehicle', 'ride_for_other', 'ride_beneficiary']) // v5 + v6 default fields
    expect(get('bus').icon).toBe('plane') // user's choice kept
    expect(get('tr').icon).toBe('car') // main categories untouched
    const added = cats.filter((c) => c.parentId === 'tr' && !['taxi', 'fuel', 'bus'].includes(c.id)).map((c) => c.systemKey).sort()
    expect(added).toEqual(['motorcycle', 'parking_tolls', 'vehicle_maintenance'])
    db4.close()
    await Dexie.delete(name)
  })

  it('stores custom field values and enforces required fields', async () => {
    const { acc } = await setup()
    const taxi = (await db.categories.toArray()).find((c) => c.systemKey === 'taxi_apps')!
    const [provider, vehicle] = taxi.fields!
    const base = { type: 'expense' as const, amount: 12_000, accountId: acc.id, categoryId: taxi.id, date: '2026-12-10' }
    const ok = await saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [provider.id]: 'DiDi', [vehicle.id]: 'motorbike', stray: 'x' } })
    expect(ok.attributes).toEqual({ [provider.id]: 'DiDi', [vehicle.id]: 'motorbike' }) // unknown keys dropped
    await expect(saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [vehicle.id]: 'bicycle' } })).rejects.toBeInstanceOf(AppError)
    // Optional fields may be left empty.
    expect((await saveTransaction({ id: crypto.randomUUID(), ...base })).attributes).toBeUndefined()
    // Make one required on the parent (Transportation): it now applies to the subcategory too.
    const transport = await db.categories.get(taxi.parentId!)
    const field = { id: 'plate', label: 'Plate', type: 'text' as const, required: true }
    await saveCategory({ ...transport!, fields: [field] })
    await expect(saveTransaction({ id: crypto.randomUUID(), ...base })).rejects.toBeInstanceOf(AppError)
    const withPlate = await saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { plate: ' ABC123 ' } })
    expect(withPlate.attributes).toEqual({ plate: 'ABC123' })
    // A list field needs options.
    await expect(saveCategory({ ...transport!, fields: [{ id: 'x', label: 'X', type: 'select', required: false, options: [] }] })).rejects.toBeInstanceOf(AppError)
  })

  it('asks for a conditional field only when its controlling answer is chosen', async () => {
    const { acc } = await setup()
    const taxi = (await db.categories.toArray()).find((c) => c.systemKey === 'taxi_apps')!
    const forOther = taxi.fields!.find((f) => f.key === 'ride_for_other')!
    const who = taxi.fields!.find((f) => f.key === 'ride_beneficiary')!
    expect(who.showIf).toEqual({ fieldId: forOther.id, value: true })
    const base = { type: 'expense' as const, amount: 9_000, accountId: acc.id, categoryId: taxi.id, date: '2026-12-10' }
    const yes = await saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [forOther.id]: true, [who.id]: 'Ana' } })
    expect(yes.attributes).toEqual({ [forOther.id]: true, [who.id]: 'Ana' })
    // With "No", the hidden answer is not kept.
    const no = await saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [forOther.id]: false, [who.id]: 'Ana' } })
    expect(no.attributes).toEqual({ [forOther.id]: false })
    // A required conditional field is required only while it is shown.
    await saveCategory({ ...taxi, fields: taxi.fields!.map((f) => (f.id === who.id ? { ...f, required: true } : f)) })
    await expect(saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [forOther.id]: true } })).rejects.toBeInstanceOf(AppError)
    await expect(saveTransaction({ id: crypto.randomUUID(), ...base, attributes: { [forOther.id]: false } })).resolves.toBeTruthy()
  })

  it('creates, moves and protects subcategories', async () => {
    const cats = await db.categories.toArray()
    const food = cats.find((c) => c.systemKey === 'food')!
    const salary = cats.find((c) => c.systemKey === 'salary')!
    const groceries = cats.find((c) => c.systemKey === 'groceries')!
    const id = crypto.randomUUID()
    const sub = await saveCategory({ id, name: 'Panadería', kind: 'income', icon: 'coffee', color: '#f97316', parentId: food.id })
    expect(sub).toMatchObject({ parentId: food.id, kind: 'expense' }) // kind comes from the parent
    // No nesting below a subcategory, no income parent for an expense with history, no self-parenting.
    await expect(saveCategory({ id: crypto.randomUUID(), name: 'X', kind: 'expense', icon: 'coffee', color: '#000000', parentId: groceries.id })).rejects.toBeInstanceOf(AppError)
    await expect(saveCategory({ id: food.id, name: 'Food', kind: 'expense', icon: 'utensils', color: '#f97316', parentId: salary.id })).rejects.toBeInstanceOf(AppError)
    // A main category with subcategories can't be deleted.
    await expect(deleteCategory(food.id)).rejects.toBeInstanceOf(AppError)
    // A subcategory can be recorded on and then can't be deleted, only deactivated.
    const { acc } = await setup()
    await saveTransaction({ id: crypto.randomUUID(), type: 'expense', amount: 8_000, accountId: acc.id, categoryId: id, date: '2026-12-10' })
    await expect(deleteCategory(id)).rejects.toBeInstanceOf(AppError)
    // Moving a subcategory to another main category keeps its transactions.
    const transport = cats.find((c) => c.systemKey === 'transport')!
    await saveCategory({ id, name: 'Panadería', kind: 'expense', icon: 'coffee', color: '#f97316', parentId: transport.id })
    expect((await db.categories.get(id))?.parentId).toBe(transport.id)
    expect(await db.transactions.where('categoryId').equals(id).count()).toBe(1)
  })

  it('reorders sibling categories only', async () => {
    const mains = (await db.categories.orderBy('sortOrder').toArray()).filter((c) => c.kind === 'expense' && !c.parentId)
    const ids = mains.map((c) => c.id)
    await reorderCategories([ids[3], ...ids.filter((id) => id !== ids[3])])
    const after = (await db.categories.orderBy('sortOrder').toArray()).filter((c) => c.kind === 'expense' && !c.parentId)
    expect(after[0].id).toBe(ids[3])
    expect(after.map((c) => c.sortOrder)).toEqual(after.map((_, i) => i))
    // Mixing a main category with a subcategory is refused.
    const sub = (await db.categories.toArray()).find((c) => c.parentId)!
    await expect(reorderCategories([ids[0], sub.id])).rejects.toBeInstanceOf(AppError)
  })

  it('exports every table in the JSON backup', async () => {
    const { acc, salary } = await setup()
    await saveTransaction({ id: crypto.randomUUID(), type: 'income', amount: 5_000_000, accountId: acc.id, categoryId: salary.id, date: '2026-12-01' })
    const b = await buildBackup()
    expect(b.format).toBe('fapp-backup')
    expect(b.schemaVersion).toBe(7)
    expect(b.data.accounts).toHaveLength(1)
    expect(b.data.transactions).toHaveLength(1)
    expect(b.data.categories.filter((c) => !c.parentId)).toHaveLength(16)
    expect(JSON.parse(JSON.stringify(b))).toEqual(b)
  })
})
