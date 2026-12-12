import type { CategoryField, AttributeValue } from '@/types/domain'
import { hasMessage, t } from './index'

/** Built-in fields follow the app language; custom ones show what the user typed. */
export function fieldLabel(f: CategoryField): string {
  const k = `attr.${f.key}`
  return f.key && !f.labelEdited && hasMessage(k) ? t(k) : f.label
}

export function optionLabel(f: CategoryField, option: string): string {
  const k = `attr.${f.key}.${option}`
  return f.key && hasMessage(k) ? t(k) : option
}

/** Human-readable value for lists and search. */
export function formatAttribute(f: CategoryField, v: AttributeValue): string {
  if (f.type === 'boolean') return v ? `${fieldLabel(f)}: ${t('fields.yes')}` : ''
  if (f.type === 'select') return optionLabel(f, String(v))
  return String(v)
}

/** "DiDi · Motorbike": the filled values of a transaction, in field order. */
export function attributeSummary(attributes: Record<string, AttributeValue> | undefined, fields: CategoryField[]): string {
  if (!attributes) return ''
  return fields
    .map((f) => (f.id in attributes && attributes[f.id] !== null && attributes[f.id] !== '' ? formatAttribute(f, attributes[f.id]) : ''))
    .filter(Boolean)
    .join(' · ')
}
