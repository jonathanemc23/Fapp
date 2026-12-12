import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { Account } from '@/types/domain'
import { isValidISODate } from '@/utils/dates'
import { nowISO } from '@/utils/ids'
import { MAX_MINOR } from '@/utils/money'

export const ACCOUNT_TYPE_LABELS: Record<Account['type'], string> = {
  cash: 'Efectivo',
  checking: 'Cuenta corriente',
  savings: 'Cuenta de ahorros',
  wallet: 'Billetera digital',
  credit_card: 'Tarjeta de crédito',
  other: 'Otra',
}

const accountSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(60),
  type: z.enum(['cash', 'checking', 'savings', 'wallet', 'credit_card', 'other']),
  currency: z.enum(['COP', 'USD', 'EUR']),
  openingBalance: z.number().int().min(-MAX_MINOR).max(MAX_MINOR),
  openingDate: z.string().refine(isValidISODate),
  isActive: z.boolean().default(true),
  icon: z.string().max(40),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
})

export type AccountInput = z.input<typeof accountSchema>

export async function saveAccount(input: AccountInput): Promise<Account> {
  const parsed = accountSchema.safeParse(input)
  if (!parsed.success) throw new AppError('Revisa el nombre y el saldo inicial de la cuenta.', 'invalid_input')
  const data = parsed.data
  return db.transaction('rw', db.accounts, db.transactions, async () => {
    const existing = await db.accounts.get(data.id)
    if (existing && existing.currency !== data.currency) {
      const used = await db.transactions.where('accountId').equals(data.id).count()
      if (used > 0) throw new AppError('No se puede cambiar la moneda de una cuenta con movimientos.', 'currency_locked')
    }
    const now = nowISO()
    const account: Account = { ...data, createdAt: existing?.createdAt ?? now, updatedAt: now }
    await db.accounts.put(account)
    return account
  })
}

export async function setAccountActive(id: string, isActive: boolean): Promise<void> {
  await db.accounts.update(id, { isActive, updatedAt: nowISO() })
}

/** Deletes an account only if nothing references it; otherwise it must be deactivated. */
export async function deleteAccount(id: string): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    const used =
      (await db.transactions.where('accountId').equals(id).count()) +
      (await db.transactions.where('toAccountId').equals(id).count())
    if (used > 0) throw new AppError('La cuenta tiene movimientos. Desactívala en lugar de eliminarla.', 'in_use')
    await db.accounts.delete(id)
  })
}
