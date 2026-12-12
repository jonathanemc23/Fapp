import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import { saveAccount } from '@/services/accounts/accountService'
import { deleteTransaction, saveTransaction } from '@/services/transactions/transactionService'
import { closeReceivable, recordReimbursement, reopenReceivable } from '@/services/shared/sharedService'
import { receivableInfos, withOwnShare } from '@/services/shared/receivables'
import { accountBalance, periodTotals, spendingByCategory } from '@/services/finance'

const uuid = () => crypto.randomUUID()
const month = { start: '2026-12-01', end: '2026-12-31' }

async function setup() {
  await db.delete()
  await db.open()
  const bank = await saveAccount({ id: uuid(), name: 'Bank', type: 'savings', currency: 'COP', openingBalance: 1_000_000, openingDate: '2026-12-01', icon: 'landmark', color: '#2563eb' })
  const card = await saveAccount({ id: uuid(), name: 'Visa', type: 'credit_card', currency: 'COP', openingBalance: 0, openingDate: '2026-12-01', icon: 'credit-card', color: '#16a34a' })
  const food = (await db.categories.toArray()).find((c) => c.systemKey === 'food')!
  return { bank, card, food }
}

const state = async () => {
  const txs = await db.transactions.toArray()
  return { txs, infos: receivableInfos(await db.receivables.toArray(), txs), receivables: await db.receivables.toArray() }
}

describe('shared expenses and reimbursements', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  it('splits a card purchase, tracks partial payments and keeps reports to your share', async () => {
    const { bank, card, food } = await setup()
    const dinner = await saveTransaction(
      { id: uuid(), type: 'expense', amount: 90_000, accountId: card.id, categoryId: food.id, date: '2026-12-05', description: 'Dinner' },
      { shares: [{ name: 'Ana', amount: 30_000 }, { name: 'Luis', amount: 30_000 }] },
    )
    let s = await state()
    expect(s.infos.map((i) => [i.state, i.outstanding])).toEqual([['open', 30_000], ['open', 30_000]])
    const ana = s.receivables.find((r) => r.amount === 30_000 && s.infos[0].receivable.id === r.id)!

    // Ana pays 10k, then 20k: partial, then paid. Money lands in the bank; it is not income.
    await recordReimbursement({ id: uuid(), receivableId: ana.id, amount: 10_000, accountId: bank.id, date: '2026-12-06' })
    s = await state()
    expect(s.infos.find((i) => i.receivable.id === ana.id)).toMatchObject({ state: 'partial', paid: 10_000, outstanding: 20_000 })
    await expect(recordReimbursement({ id: uuid(), receivableId: ana.id, amount: 25_000, accountId: bank.id, date: '2026-12-07' })).rejects.toBeInstanceOf(AppError)
    await recordReimbursement({ id: uuid(), receivableId: ana.id, amount: 20_000, accountId: bank.id, date: '2026-12-07' })
    s = await state()
    expect(s.infos.find((i) => i.receivable.id === ana.id)?.state).toBe('paid')

    const bankAcc = (await db.accounts.get(bank.id))!
    const cardAcc = (await db.accounts.get(card.id))!
    expect(accountBalance(bankAcc, s.txs)).toBe(1_030_000)
    expect(accountBalance(cardAcc, s.txs)).toBe(-90_000) // the purchase stays on the card, unchanged
    const own = withOwnShare(s.txs, s.receivables)
    expect(periodTotals(own, month, 'COP').expenses).toBe(30_000) // only my share
    expect(periodTotals(own, month, 'COP').income).toBe(0) // reimbursements are not income
    expect(spendingByCategory(own, month, 'COP')).toEqual([{ categoryId: food.id, amount: 30_000 }])
    expect((await db.transactions.get(dinner.id))!.amount).toBe(90_000) // the record keeps its original value

    // Luis never pays: assume it as mine. My expense grows back; nothing is outstanding.
    const luis = s.infos.find((i) => i.receivable.id !== ana.id)!.receivable
    await closeReceivable(luis.id, 'assumed')
    s = await state()
    expect(s.infos.find((i) => i.receivable.id === luis.id)).toMatchObject({ state: 'assumed', outstanding: 0, closedAmount: 30_000 })
    expect(periodTotals(withOwnShare(s.txs, s.receivables), month, 'COP').expenses).toBe(60_000)
    await reopenReceivable(luis.id)
    s = await state()
    expect(s.infos.find((i) => i.receivable.id === luis.id)?.state).toBe('open')

    // The expense can't be deleted while it has payments; shares can't drop below what was paid.
    await expect(deleteTransaction(dinner.id)).rejects.toBeInstanceOf(AppError)
    await expect(
      saveTransaction({ ...dinner, type: 'expense' }, { shares: [{ personId: ana.personId, amount: 20_000 }] }),
    ).rejects.toBeInstanceOf(AppError)
    // Shares can't exceed the expense.
    await expect(saveTransaction({ ...dinner, type: 'expense', amount: 50_000 })).rejects.toBeInstanceOf(AppError)
  })

  it('reuses people by name and removes unpaid shares with their expense', async () => {
    const { bank, food } = await setup()
    const a = await saveTransaction({ id: uuid(), type: 'expense', amount: 20_000, accountId: bank.id, categoryId: food.id, date: '2026-12-05' }, { shares: [{ name: 'Ana', amount: 20_000 }] })
    await saveTransaction({ id: uuid(), type: 'expense', amount: 10_000, accountId: bank.id, categoryId: food.id, date: '2026-12-06' }, { shares: [{ name: ' ana ', amount: 5_000 }] })
    expect(await db.people.count()).toBe(1)
    await expect(
      saveTransaction({ id: uuid(), type: 'expense', amount: 10_000, accountId: bank.id, categoryId: food.id, date: '2026-12-06' }, { shares: [{ name: 'Ana', amount: 11_000 }] }),
    ).rejects.toBeInstanceOf(AppError)
    await deleteTransaction(a.id)
    expect(await db.receivables.where('transactionId').equals(a.id).count()).toBe(0)
  })

  it('records a credit card payment as a transfer, never as an expense', async () => {
    const { bank, card, food } = await setup()
    await saveTransaction({ id: uuid(), type: 'expense', amount: 50_000, accountId: card.id, categoryId: food.id, date: '2026-12-05' })
    await saveTransaction({ id: uuid(), type: 'transfer', amount: 50_000, accountId: bank.id, toAccountId: card.id, date: '2026-12-20' })
    const txs = await db.transactions.toArray()
    expect(periodTotals(txs, month, 'COP').expenses).toBe(50_000)
    expect(accountBalance((await db.accounts.get(card.id))!, txs)).toBe(0)
    expect(accountBalance((await db.accounts.get(bank.id))!, txs)).toBe(950_000)
  })
})
