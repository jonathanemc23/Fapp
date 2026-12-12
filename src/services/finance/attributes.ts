import type { AttributeValue, Category, CategoryField, CurrencyCode, ExchangeRate, Transaction } from '@/types/domain'
import type { DateRange } from '@/utils/dates'
import { fieldsFor, visibleFields } from '@/services/categories/fields'
import { convertMinor } from './currency'

export interface AttributeGroup {
  /** The answer; null groups the records where the field was shown but left empty. */
  value: AttributeValue | null
  count: number
  /** In the primary currency; refunds subtract. */
  amount: number
}

export interface FieldBreakdown {
  field: CategoryField
  groups: AttributeGroup[]
  /** Records that answered this field. */
  answered: number
}

/** Fields that make sense to group by. Numbers and dates are left out. */
const GROUPABLE = new Set(['select', 'boolean', 'text'])

/**
 * Count and amount per answer of every extra field, for the records of the given
 * categories in a period. A follow-up field only counts the records where it was shown.
 * Text answers are grouped ignoring case and surrounding spaces. Fields nobody answered are left out.
 */
export function attributeBreakdowns(
  txs: Transaction[],
  range: DateRange,
  kind: 'expense' | 'income',
  categoryIds: Set<string>,
  categories: Map<string, Category>,
  primary: CurrencyCode,
  rates: ExchangeRate[] = [],
): FieldBreakdown[] {
  const byField = new Map<string, { field: CategoryField; groups: Map<string, AttributeGroup>; answered: number }>()
  for (const tx of txs) {
    if (!tx.categoryId || !categoryIds.has(tx.categoryId) || tx.date < range.start || tx.date > range.end) continue
    if (kind === 'expense' ? tx.type !== 'expense' && tx.type !== 'refund' : tx.type !== 'income') continue
    const v = convertMinor(tx.amount, tx.currency, primary, rates, tx.date)
    if (v === null) continue
    const signed = tx.type === 'refund' ? -v : v
    const attrs = tx.attributes ?? {}
    for (const f of visibleFields(fieldsFor(categories.get(tx.categoryId), categories), attrs)) {
      if (!GROUPABLE.has(f.type)) continue
      let entry = byField.get(f.id)
      if (!entry) byField.set(f.id, (entry = { field: f, groups: new Map(), answered: 0 }))
      const raw = attrs[f.id]
      const empty = raw === undefined || raw === null || (typeof raw === 'string' && raw.trim() === '')
      // A Yes/No switch left untouched means No.
      const value: AttributeValue | null = empty ? (f.type === 'boolean' ? false : null) : typeof raw === 'string' ? raw.trim() : raw
      const key = value === null ? '\u0000' : typeof value === 'string' ? value.toLocaleLowerCase() : String(value)
      const g = entry.groups.get(key) ?? { value, count: 0, amount: 0 }
      g.count++
      g.amount += signed
      entry.groups.set(key, g)
      if (value !== null) entry.answered++
    }
  }
  return [...byField.values()]
    // A Yes/No field only matters once someone answered Yes.
    .filter((e) => e.answered > 0 && (e.field.type !== 'boolean' || [...e.groups.values()].some((g) => g.value === true)))
    .map((e) => ({
      field: e.field,
      answered: e.answered,
      groups: [...e.groups.values()].sort((a, b) => (a.value === null ? 1 : b.value === null ? -1 : b.amount - a.amount || b.count - a.count)),
    }))
}
