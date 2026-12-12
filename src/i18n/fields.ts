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

const hasValue = (attributes: Record<string, AttributeValue>, id: string) => id in attributes && attributes[id] !== null && attributes[id] !== ''

/**
 * "DiDi · Motorbike · Someone else: Ana": the filled values of a transaction, in field order.
 * A Yes/No answer with follow-up answers is shown together with them.
 */
export function attributeSummary(attributes: Record<string, AttributeValue> | undefined, fields: CategoryField[]): string {
  if (!attributes) return ''
  const used = new Set<string>()
  const parts: string[] = []
  for (const f of fields) {
    if (used.has(f.id) || !hasValue(attributes, f.id)) continue
    const v = attributes[f.id]
    const followUps = fields.filter((d) => d.showIf?.fieldId === f.id && d.showIf.value === v && hasValue(attributes, d.id))
    if (f.type === 'boolean' && followUps.length) {
      followUps.forEach((d) => used.add(d.id))
      const answers = followUps.map((d) => formatAttribute(d, attributes[d.id])).join(', ')
      parts.push(v ? `${fieldLabel(f).replace(/[?¿]/g, '').trim()}: ${answers}` : answers)
      continue
    }
    const text = formatAttribute(f, v)
    if (text) parts.push(text)
  }
  return parts.join(' · ')
}
