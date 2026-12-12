import type { Transaction as DexieTx } from 'dexie'
import type { Category } from '@/types/domain'
import { defaultSubcategories } from '../seed'

/**
 * v2 → v3: every existing category becomes a main category (parentId null), and each
 * built-in main category gets its default subcategories. Nothing is renamed or removed,
 * and existing transactions keep pointing at the same category ids.
 */
export async function upgradeToV3(tx: DexieTx) {
  const table = tx.table<Category, string>('categories')
  const all = await table.toArray()
  await table.toCollection().modify((c) => {
    if (c.parentId === undefined) c.parentId = null
  })
  const subs = all.filter((c) => !c.parentId && c.systemKey).flatMap((p) => defaultSubcategories({ ...p, parentId: null } as Category))
  if (subs.length) await table.bulkAdd(subs)
}
