import { db } from '../database'
import type { Category } from '@/types/domain'

export const categoriesRepo = {
  list: () => db.categories.orderBy('sortOrder').toArray(),
  get: (id: string) => db.categories.get(id),
  put: (category: Category) => db.categories.put(category),
  delete: (id: string) => db.categories.delete(id),
  countTransactions: (id: string) => db.transactions.where('categoryId').equals(id).count(),
}
