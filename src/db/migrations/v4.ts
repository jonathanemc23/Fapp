import type { Transaction as DexieTx } from 'dexie'
import type { Category } from '@/types/domain'
import { nowISO, newId } from '@/utils/ids'
import { SUBCATEGORY_SEED, V3_SUB_ICONS } from '../seed'

/**
 * v3 → v4 (bigger icon library):
 * - built-in subcategories still using their original icon get the new, more specific one;
 * - built-in main categories get any default subcategory added since v3 (e.g. Motorcycle under Transportation).
 * Icons the user picked, names, colours and transactions are left untouched.
 */
export async function upgradeToV4(tx: DexieTx) {
  const table = tx.table<Category, string>('categories')
  const newIcon = new Map(Object.values(SUBCATEGORY_SEED).flat().map(([key, , icon]) => [key, icon]))
  await table.toCollection().modify((c) => {
    if (c.parentId && c.systemKey && V3_SUB_ICONS[c.systemKey] === c.icon) c.icon = newIcon.get(c.systemKey) ?? c.icon
  })
  const all = await table.toArray()
  const now = nowISO()
  const additions: Category[] = []
  for (const parent of all.filter((c) => !c.parentId && c.systemKey)) {
    const children = all.filter((c) => c.parentId === parent.id)
    const existing = new Set(children.map((c) => c.systemKey))
    let order = children.length
    for (const [systemKey, name, icon] of SUBCATEGORY_SEED[parent.systemKey!] ?? []) {
      if (existing.has(systemKey)) continue
      additions.push({ id: newId(), name, systemKey, parentId: parent.id, kind: parent.kind, icon, color: parent.color, isActive: true, sortOrder: order++, createdAt: now, updatedAt: now })
    }
  }
  if (additions.length) await table.bulkAdd(additions)
}
