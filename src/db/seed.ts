import type { Category, CategoryKind } from '@/types/domain'
import { newId, nowISO } from '@/utils/ids'

const EXPENSE: Array<[string, string, string]> = [
  ['Vivienda', 'house', '#6366f1'],
  ['Alimentación', 'utensils', '#f97316'],
  ['Transporte', 'car', '#0ea5e9'],
  ['Salud', 'heart-pulse', '#ef4444'],
  ['Entretenimiento', 'film', '#a855f7'],
  ['Compras', 'shopping-bag', '#ec4899'],
  ['Suscripciones', 'repeat', '#14b8a6'],
  ['Educación', 'graduation-cap', '#3b82f6'],
  ['Viajes', 'plane', '#06b6d4'],
  ['Cuidado personal', 'sparkles', '#d946ef'],
  ['Otros gastos', 'ellipsis', '#64748b'],
]

const INCOME: Array<[string, string, string]> = [
  ['Salario', 'briefcase', '#16a34a'],
  ['Freelance', 'laptop', '#0d9488'],
  ['Inversiones', 'trending-up', '#2563eb'],
  ['Negocio', 'store', '#ca8a04'],
  ['Otros ingresos', 'ellipsis', '#64748b'],
]

export function defaultCategories(): Category[] {
  const now = nowISO()
  const make = (kind: CategoryKind) => ([name, icon, color]: [string, string, string], i: number): Category => ({
    id: newId(),
    name,
    kind,
    icon,
    color,
    isActive: true,
    sortOrder: i,
    createdAt: now,
    updatedAt: now,
  })
  return [...EXPENSE.map(make('expense')), ...INCOME.map(make('income'))]
}
