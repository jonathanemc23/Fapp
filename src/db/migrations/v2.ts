import type { Transaction as DexieTx } from 'dexie'
import type { Category } from '@/types/domain'
import { EXPENSE_SEED, INCOME_SEED } from '../seed'

/** v1 → v2: tag the built-in categories (matched by kind and original Spanish name) with their systemKey. */
export async function upgradeToV2(tx: DexieTx) {
  const byName = new Map<string, string>()
  for (const [key, name] of EXPENSE_SEED) byName.set(`expense:${name}`, key)
  for (const [key, name] of INCOME_SEED) byName.set(`income:${name}`, key)
  await tx
    .table<Category, string>('categories')
    .toCollection()
    .modify((c) => {
      if (c.systemKey === undefined) c.systemKey = byName.get(`${c.kind}:${c.name}`) ?? null
    })
}
