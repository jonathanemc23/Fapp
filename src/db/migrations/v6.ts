import type { Transaction as DexieTx } from 'dexie'
import type { Category } from '@/types/domain'
import { defaultFields } from '../seed'

/**
 * v5 → v6 (conditional fields): Taxi & ride apps gets "For someone else" (Yes/No)
 * and "Who was it for?", shown only when the answer is Yes. Added after the
 * user's own fields, only if missing and there is room (10 fields max).
 */
export async function upgradeToV6(tx: DexieTx) {
  await tx
    .table<Category, string>('categories')
    .toCollection()
    .modify((c) => {
      if (c.systemKey !== 'taxi_apps' || !c.parentId) return
      const current = c.fields ?? []
      if (current.some((f) => f.key === 'ride_for_other')) return
      const extra = (defaultFields(c.systemKey) ?? []).filter((f) => f.key === 'ride_for_other' || f.key === 'ride_beneficiary')
      if (current.length + extra.length > 10) return
      c.fields = [...current, ...extra]
    })
}
