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
})

export type CategoryInput = z.input<typeof categorySchema>

export async function saveCategory(input: CategoryInput): Promise<Category> {
  const parsed = categorySchema.safeParse(input)
  if (!parsed.success) throw new AppError('Escribe un nombre para la categoría.', 'invalid_input')
  const data = parsed.data
  return db.transaction('rw', db.categories, db.transactions, async () => {
    const existing = await db.categories.get(data.id)
    if (existing && existing.kind !== data.kind) {
      const used = await db.transactions.where('categoryId').equals(data.id).count()
      if (used > 0) throw new AppError('No se puede cambiar el tipo de una categoría con movimientos.', 'kind_locked')
    }
    const now = nowISO()
    const sortOrder = existing?.sortOrder ?? (await db.categories.where('kind').equals(data.kind).count())
    const category: Category = { ...data, sortOrder, createdAt: existing?.createdAt ?? now, updatedAt: now }
    await db.categories.put(category)
    return category
  })
}

export async function setCategoryActive(id: string, isActive: boolean): Promise<void> {
  await db.categories.update(id, { isActive, updatedAt: nowISO() })
}

export async function deleteCategory(id: string): Promise<void> {
  await db.transaction('rw', db.categories, db.transactions, async () => {
    const used = await db.transactions.where('categoryId').equals(id).count()
    if (used > 0) throw new AppError('La categoría tiene movimientos. Desactívala en lugar de eliminarla.', 'in_use')
    await db.categories.delete(id)
  })
}
