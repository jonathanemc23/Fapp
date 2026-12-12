import type { Category } from '@/types/domain'
import { t, type MessageKey } from './index'

/** Built-in categories follow the app language; user-created or renamed ones keep their own name. */
export function categoryName(c: Pick<Category, 'name' | 'systemKey'>): string {
  return c.systemKey ? t(`cat.sys.${c.systemKey}` as MessageKey) : c.name
}

/** "Food › Groceries" for a subcategory, just "Food" for a main category. */
export function categoryPath(c: Category, categories: Map<string, Category>): string {
  const parent = c.parentId ? categories.get(c.parentId) : undefined
  return parent ? `${categoryName(parent)} › ${categoryName(c)}` : categoryName(c)
}
