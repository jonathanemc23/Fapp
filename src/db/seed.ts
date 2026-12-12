import type { Category, CategoryField, CategoryKind } from '@/types/domain'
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

/** Icons the v3 defaults used, so v4 only updates icons the user never changed. */
export const V3_SUB_ICONS: Record<string, string> = {
  utilities: 'zap',
  groceries: 'shopping-bag',
  delivery: 'bus',
  public_transport: 'bus',
  taxi_apps: 'car',
  parking_tolls: 'receipt',
  doctor: 'heart-pulse',
  pharmacy: 'receipt',
  health_insurance: 'heart-pulse',
  movies_events: 'film',
  outings: 'music',
  home_goods: 'house',
  streaming: 'film',
  tuition: 'graduation-cap',
  courses: 'laptop',
  flights: 'plane',
  lodging: 'house',
  travel_activities: 'sparkles',
  haircut: 'sparkles',
  beauty: 'sparkles',
  dividends: 'trending-up',
  interest: 'piggy-bank',
}

/** Default subcategories by parent systemKey. They take their parent's colour. */
export const SUBCATEGORY_SEED: Record<string, SubSeed[]> = {
  housing: [
    ['rent', 'Arriendo', 'house'],
    ['utilities', 'Servicios públicos', 'lightbulb'],
    ['internet_phone', 'Internet y celular', 'wifi'],
    ['home_maintenance', 'Mantenimiento', 'wrench'],
  ],
  food: [
    ['groceries', 'Mercado', 'shopping-cart'],
    ['restaurants', 'Restaurantes', 'utensils'],
    ['coffee_snacks', 'Café y snacks', 'coffee'],
    ['delivery', 'Domicilios', 'package'],
  ],
  transport: [
    ['fuel', 'Gasolina', 'fuel'],
    ['public_transport', 'Transporte público', 'bus-front'],
    ['taxi_apps', 'Taxi y apps', 'map-pinned'],
    ['parking_tolls', 'Parqueadero y peajes', 'square-parking'],
    ['motorcycle', 'Moto', 'motorbike'],
    ['vehicle_maintenance', 'Mantenimiento del vehículo', 'wrench'],
  ],
  health: [
    ['doctor', 'Citas médicas', 'stethoscope'],
    ['pharmacy', 'Farmacia', 'pill'],
    ['health_insurance', 'Seguro de salud', 'shield'],
    ['gym', 'Gimnasio', 'dumbbell'],
  ],
  entertainment: [
    ['movies_events', 'Cine y eventos', 'ticket'],
    ['games', 'Juegos', 'gamepad-2'],
    ['outings', 'Salidas', 'party-popper'],
  ],
  shopping: [
    ['clothing', 'Ropa', 'shirt'],
    ['electronics', 'Tecnología', 'smartphone'],
    ['home_goods', 'Hogar', 'sofa'],
    ['gifts', 'Regalos', 'gift'],
  ],
  subscriptions: [
    ['streaming', 'Streaming', 'tv'],
    ['software', 'Software y apps', 'laptop'],
  ],
  education: [
    ['tuition', 'Matrícula', 'school'],
    ['courses', 'Cursos', 'notebook-pen'],
    ['books', 'Libros', 'book'],
  ],
  travel: [
    ['flights', 'Vuelos', 'plane-takeoff'],
    ['lodging', 'Alojamiento', 'hotel'],
    ['travel_activities', 'Actividades', 'map'],
  ],
  personal_care: [
    ['haircut', 'Peluquería', 'scissors'],
    ['beauty', 'Belleza y cuidado', 'spray-can'],
  ],
  salary: [['bonus', 'Bonificaciones', 'gift']],
  investments: [
    ['dividends', 'Dividendos', 'chart-line'],
    ['interest', 'Intereses', 'percent'],
  ],
}

/** Built-in custom fields for some default subcategories (fresh ids each time). */
export function defaultFields(systemKey: string | null | undefined): CategoryField[] | undefined {
  if (systemKey === 'taxi_apps') {
    const forOther = newId()
    return [
      { id: newId(), key: 'ride_provider', label: 'Proveedor', type: 'select', options: ['Uber', 'DiDi', 'inDrive', 'Cabify', 'Picap', 'other'], required: false },
      { id: newId(), key: 'ride_vehicle', label: 'Tipo de vehículo', type: 'select', options: ['car', 'motorbike'], required: false },
      // v6: conditional field. "Who was it for?" only appears when "For someone else" is Yes.
      { id: forOther, key: 'ride_for_other', label: 'Para otra persona', type: 'boolean', required: false },
      { id: newId(), key: 'ride_beneficiary', label: '¿Para quién?', type: 'text', required: false, showIf: { fieldId: forOther, value: true } },
    ]
  }
  return undefined
}

/** Builds the default subcategories for one parent (used by first install and the v3 migration). */
export function defaultSubcategories(parent: Pick<Category, 'id' | 'kind' | 'color' | 'systemKey'>, now = nowISO()): Category[] {
  return (SUBCATEGORY_SEED[parent.systemKey ?? ''] ?? []).map(([systemKey, name, icon], i) => ({
    id: newId(),
    name,
    systemKey,
    parentId: parent.id,
    kind: parent.kind,
    ...(defaultFields(systemKey) ? { fields: defaultFields(systemKey) } : {}),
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
