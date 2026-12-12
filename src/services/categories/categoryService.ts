import { z } from 'zod'
import { db } from '@/db/database'
import { AppError } from '@/db/errors'
import type { Category } from '@/types/domain'
import { nowISO } from '@/utils/ids'

const categorySchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(40),
  kind: z.enum(['income', 'expense']),
  icon: z.string().max(40),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  isActive: z.boolean().default(true),
  systemKey: z.string().nullable().optional(),
  parentId: z.string().nullable().optional(),
})

export type CategoryInput = z.input<typeof categorySchema>

export async function saveCategory(input: CategoryInput): Promise<Category> {
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) throw new AppError('err.invalidCategory')
  const data = parsed.data
  return db.transaction('rw', db.categories, db.transactions, async () => {
    const existing = await db.categories.get(data.id)
    const parentId = data.parentId ?? null
    const childCount = existing ? await db.categories.where('parentId').equals(data.id).count() : 0
    let kind = data.kind
    if (parentId) {
      // One level only: the parent must be a main category of the same kind, and not this one.
      const parent = await db.categories.get(parentId)
      if (!parent || parent.parentId || parent.id === data.id) throw new AppError('err.parentInvalid')
      if (childCount > 0) throw new AppError('err.hasChildren')
      kind = parent.kind
    }
    if (existing && existing.kind !== kind) {
      const used = await db.transactions.where('categoryId').equals(data.id).count()
      if (used > 0) throw new AppError('err.kindLocked')
      if (childCount > 0) throw new AppError('err.hasChildren')
    }
    const now = nowISO()
    const moved = existing && (existing.parentId ?? null) !== parentId
    const sortOrder =
      existing && !moved
        ? existing.sortOrder
        : parentId
          ? await db.categories.where('parentId').equals(parentId).count()
          : await db.categories.where('kind').equals(kind).count()
    const category: Category = { ...data, kind, parentId, systemKey: data.systemKey ?? null, sortOrder, createdAt: existing?.createdAt ?? now, updatedAt: now }
    await db.categories.put(category)
    return category
  })
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<void> {
  await db.categories.update(id, { isActive, updatedAt: nowISO() })
}

export async function deleteCategory(id: string): Promise<void> {
  await db.transaction('rw', db.categories, db.transactions, async () => {
    if ((await db.categories.where('parentId').equals(id).count()) > 0) throw new AppError('err.hasChildren')
    const used = await db.transactions.where('categoryId').equals(id).count()
    if (used > 0) throw new AppError('err.categoryInUse')
    await db.categories.delete(id)
  })
}
