import type { Category, CategoryKind } from '@/types/domain'
import { newId, nowISO } from '@/utils/ids'

type Seed = [systemKey: string, spanishName: string, icon: string, color: string]

/** Built-in categories. `name` keeps the Spanish label; the UI shows the translation of `systemKey`. */
export const EXPENSE_SEED: Seed[] = [
  ['housing', 'Vivienda', 'house', '#6366f1'],
  ['food', 'Alimentación', 'utensils', '#f97316'],
  ['transport', 'Transporte', 'car', '#0ea5e9'],
  ['health', 'Salud', 'heart-pulse', '#ef4444'],
  ['entertainment', 'Entretenimiento', 'film', '#a855f7'],
  ['shopping', 'Compras', 'shopping-bag', '#ec4899'],
  ['subscriptions', 'Suscripciones', 'repeat', '#14b8a6'],
  ['education', 'Educación', 'graduation-cap', '#3b82f6'],
  ['travel', 'Viajes', 'plane', '#06b6d4'],
  ['personal_care', 'Cuidado personal', 'sparkles', '#d946ef'],
  ['other_expense', 'Otros gastos', 'ellipsis', '#64748b'],
]

export const INCOME_SEED: Seed[] = [
  ['salary', 'Salario', 'briefcase', '#16a34a'],
  ['freelance', 'Freelance', 'laptop', '#0d9488'],
  ['investments', 'Inversiones', 'trending-up', '#2563eb'],
  ['business', 'Negocio', 'store', '#ca8a04'],
  ['other_income', 'Otros ingresos', 'ellipsis', '#64748b'],
]

export function defaultCategories(): Category[] {
  const now = nowISO()
  const make = (kind: CategoryKind) => ([systemKey, name, icon, color]: Seed, i: number): Category => ({
    id: newId(),
    name,
    systemKey,
    kind,
    icon,
    color,
    isActive: true,
    sortOrder: i,
    createdAt: now,
    updatedAt: now,
  })
  return [...EXPENSE_SEED.map(make('expense')), ...INCOME_SEED.map(make('income'))]
}
