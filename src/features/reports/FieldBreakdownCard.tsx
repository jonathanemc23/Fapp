import { Panel } from '@/components/layout/PageHeader'
import { Money } from '@/components/common/Money'
import type { FieldBreakdown } from '@/services/finance'
import type { AttributeValue, CategoryField, CurrencyCode } from '@/types/domain'
import { fieldLabel, optionLabel } from '@/i18n/fields'
import { t } from '@/i18n'

function answerLabel(f: CategoryField, v: AttributeValue | null): string {
  if (v === null) return t('stats.notSpecified')
  if (f.type === 'boolean') return v ? t('fields.yes') : t('fields.no')
  if (f.type === 'select') return optionLabel(f, String(v))
  return String(v)
}

/** One extra field: amount and number of records per answer, as ranked bars. */
export function FieldBreakdownCard({ data, currency, color, context }: { data: FieldBreakdown; currency: CurrencyCode; color: string; context?: string }) {
  const max = Math.max(...data.groups.map((g) => Math.abs(g.amount)), 1)
  const total = data.groups.reduce((s, g) => s + g.amount, 0)
  return (
    <Panel className="p-4">
      <p className="text-sm font-semibold">{fieldLabel(data.field)}</p>
      {context && <p className="text-xs text-muted">{context}</p>}
      <ul className="mt-3 space-y-3">
        {data.groups.map((g) => (
          <li key={String(g.value)}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className={`truncate font-medium ${g.value === null ? 'text-muted' : ''}`}>{answerLabel(data.field, g.value)}</span>
              <span className="shrink-0">
                <Money value={g.amount} currency={currency} className="font-semibold" />
                <span className="num ml-1.5 text-xs text-faint">
                  {t('stats.records', { n: g.count })}
                  {total > 0 && ` · ${Math.round((g.amount / total) * 100)}%`}
                </span>
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, (Math.abs(g.amount) / max) * 100)}%`, backgroundColor: g.value === null ? '#94a3b8' : color }} />
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
