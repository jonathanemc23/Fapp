import type { AttributeValue, Category, CategoryField } from '@/types/domain'
import { isValidISODate } from '@/utils/dates'

/** Fields that apply to a category: its parent's first, then its own. */
export function fieldsFor(category: Category | undefined, categories: Map<string, Category> | Category[]): CategoryField[] {
  if (!category) return []
  const map = Array.isArray(categories) ? new Map(categories.map((c) => [c.id, c])) : categories
  const parent = category.parentId ? map.get(category.parentId) : undefined
  return [...(parent?.fields ?? []), ...(category.fields ?? [])]
}

/**
 * Fields to ask for, given the values entered so far: a field with `showIf`
 * appears only while its controlling field has that value (and is itself shown).
 * If the controlling field was deleted, the field is always shown so nothing is lost.
 */
export function visibleFields(fields: CategoryField[], values: Record<string, AttributeValue> | undefined): CategoryField[] {
  const byId = new Map(fields.map((f) => [f.id, f]))
  const shown = (f: CategoryField, depth: number): boolean => {
    if (!f.showIf) return true
    const ctrl = byId.get(f.showIf.fieldId)
    if (!ctrl || ctrl.id === f.id) return true
    if (depth > 5) return false
    return shown(ctrl, depth + 1) && values?.[ctrl.id] === f.showIf.value
  }
  return fields.filter((f) => shown(f, 0))
}

export function isEmptyValue(v: AttributeValue | undefined | null): boolean {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '')
}

/**
 * Validates and cleans attribute values against the fields.
 * Returns the cleaned record, or the label of the first invalid/missing field.
 * Values for fields that no longer exist are dropped only from new input; stored data is never rewritten here.
 */
export function cleanAttributes(
  fields: CategoryField[],
  input: Record<string, AttributeValue> | undefined,
): { ok: true; value: Record<string, AttributeValue> } | { ok: false; field: CategoryField } {
  const out: Record<string, AttributeValue> = {}
  // Hidden fields are neither required nor kept.
  for (const f of visibleFields(fields, input)) {
    const raw = input?.[f.id]
    if (isEmptyValue(raw) || (f.type === 'boolean' && raw === false && f.required)) {
      if (f.required && f.type !== 'boolean') return { ok: false, field: f }
      if (f.type === 'boolean' && raw === false) out[f.id] = false
      continue
    }
    switch (f.type) {
      case 'text':
        if (typeof raw !== 'string' || raw.length > 200) return { ok: false, field: f }
        out[f.id] = raw.trim()
        break
      case 'number': {
        const n = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'))
        if (!Number.isFinite(n)) return { ok: false, field: f }
        out[f.id] = n
        break
      }
      case 'select':
        if (typeof raw !== 'string' || !(f.options ?? []).includes(raw)) return { ok: false, field: f }
        out[f.id] = raw
        break
      case 'boolean':
        out[f.id] = raw === true
        break
      case 'date':
        if (typeof raw !== 'string' || !isValidISODate(raw)) return { ok: false, field: f }
        out[f.id] = raw
        break
    }
  }
  return { ok: true, value: out }
}
