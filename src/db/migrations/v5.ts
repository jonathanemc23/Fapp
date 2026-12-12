import type { Transaction as DexieTx } from 'dexie'
import type { Category } from '@/types/domain'
import { defaultFields } from '../seed'

/**
 * v4 → v5 (custom fields per category): built-in subcategories that come with
 * default fields (Taxi & ride apps: provider, vehicle type) get them, unless the
 * user already defined fields there. The ride-app subcategory also gets the new
 * ride-request icon if it still has the previous default.
 */
export async function upgradeToV5(tx: DexieTx) {
  await tx
    .table<Category, string>('categories')
    .toCollection()
    .modify((c) => {
      const fields = defaultFields(c.systemKey)
      if (c.parentId && fields && !c.fields?.length) c.fields = fields
      if (c.systemKey === 'taxi_apps' && (c.icon === 'car-taxi-front' || c.icon === 'car')) c.icon = 'map-pinned'
    })
}
