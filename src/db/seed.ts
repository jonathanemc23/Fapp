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

type SubSeed = [systemKey: string, spanishName: string, icon: string]

/** Default subcategories by parent systemKey. They take their parent's colour. */
export const SUBCATEGORY_SEED: Record<string, SubSeed[]> = {
  housing: [
    ['rent', 'Arriendo', 'house'],
    ['utilities', 'Servicios públicos', 'zap'],
    ['internet_phone', 'Internet y celular', 'wifi'],
    ['home_maintenance', 'Mantenimiento', 'wrench'],
  ],
  food: [
    ['groceries', 'Mercado', 'shopping-bag'],
    ['restaurants', 'Restaurantes', 'utensils'],
    ['coffee_snacks', 'Café y snacks', 'coffee'],
    ['delivery', 'Domicilios', 'bus'],
  ],
  transport: [
    ['fuel', 'Gasolina', 'fuel'],
    ['public_transport', 'Transporte público', 'bus'],
    ['taxi_apps', 'Taxi y apps', 'car'],
    ['parking_tolls', 'Parqueadero y peajes', 'receipt'],
  ],
  health: [
    ['doctor', 'Citas médicas', 'heart-pulse'],
    ['pharmacy', 'Farmacia', 'receipt'],
    ['health_insurance', 'Seguro de salud', 'heart-pulse'],
    ['gym', 'Gimnasio', 'dumbbell'],
  ],
  entertainment: [
    ['movies_events', 'Cine y eventos', 'film'],
    ['games', 'Juegos', 'gamepad-2'],
    ['outings', 'Salidas', 'music'],
  ],
  shopping: [
    ['clothing', 'Ropa', 'shirt'],
    ['electronics', 'Tecnología', 'smartphone'],
    ['home_goods', 'Hogar', 'house'],
    ['gifts', 'Regalos', 'gift'],
  ],
  subscriptions: [
    ['streaming', 'Streaming', 'film'],
    ['software', 'Software y apps', 'laptop'],
  ],
  education: [
    ['tuition', 'Matrícula', 'graduation-cap'],
    ['courses', 'Cursos', 'laptop'],
    ['books', 'Libros', 'book'],
  ],
  travel: [
    ['flights', 'Vuelos', 'plane'],
    ['lodging', 'Alojamiento', 'house'],
    ['travel_activities', 'Actividades', 'sparkles'],
  ],
  personal_care: [
    ['haircut', 'Peluquería', 'sparkles'],
    ['beauty', 'Belleza y cuidado', 'sparkles'],
  ],
  salary: [['bonus', 'Bonificaciones', 'gift']],
  investments: [
    ['dividends', 'Dividendos', 'trending-up'],
    ['interest', 'Intereses', 'piggy-bank'],
  ],
}

/** Builds the default subcategories for one parent (used by first install and the v3 migration). */
export function defaultSubcategories(parent: Pick<Category, 'id' | 'kind' | 'color' | 'systemKey'>, now = nowISO()): Category[] {
  return (SUBCATEGORY_SEED[parent.systemKey ?? ''] ?? []).map(([systemKey, name, icon], i) => ({
    id: newId(),
    name,
    systemKey,
    parentId: parent.id,
    kind: parent.kind,
    icon,
    color: parent.color,
    isActive: true,
    sortOrder: i,
    createdAt: now,
    updatedAt: now,
  }))
}

export function defaultCategories(): Category[] {
  const now = nowISO()
  const make = (kind: CategoryKind) => ([systemKey, name, icon, color]: Seed, i: number): Category => ({
    id: newId(),
    name,
    systemKey,
    parentId: null,
    kind,
    icon,
    color,
    isActive: true,
    sortOrder: i,
    createdAt: now,
    updatedAt: now,
  })
  const parents = [...EXPENSE_SEED.map(make('expense')), ...INCOME_SEED.map(make('income'))]
  return [...parents, ...parents.flatMap((p) => defaultSubcategories(p, now))]
}
