import { Field, Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { fieldLabel, optionLabel } from '@/i18n/fields'
import type { AttributeValue, CategoryField } from '@/types/domain'
import { cn } from '@/utils/cn'

/** Inputs for a category's custom fields, shown in the transaction sheet. */
export function AttributeFields({
  fields,
  values,
  onChange,
}: {
  fields: CategoryField[]
  values: Record<string, AttributeValue>
  onChange: (id: string, v: AttributeValue | undefined) => void
}) {
  return (
    <div className="space-y-4">
      {fields.map((f) => (
        <div key={f.id} className={f.showIf ? 'border-l-2 border-primary/40 pl-3' : undefined}>
          {renderField(f)}
        </div>
      ))}
      {fields.some((f) => f.required && f.type !== 'boolean') && <p className="text-xs text-faint">* {t('fields.required')}</p>}
    </div>
  )

  function renderField(f: CategoryField) {
        const label = `${fieldLabel(f)}${f.required && f.type !== 'boolean' ? ' *' : ''}`
        const v = values[f.id]
        switch (f.type) {
          case 'select':
            return (
              <div key={f.id}>
                <p className="mb-2 text-[13px] font-medium text-muted">{label}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={fieldLabel(f)}>
                  {(f.options ?? []).map((o) => (
                    <button
                      key={o}
                      type="button"
                      role="radio"
                      aria-checked={v === o}
                      onClick={() => onChange(f.id, v === o ? undefined : o)}
                      className={cn('h-9 rounded-full px-3.5 text-[13px] font-medium transition', v === o ? 'bg-primary text-primary-ink' : 'bg-surface text-ink')}
                    >
                      {optionLabel(f, o)}
                    </button>
                  ))}
                </div>
              </div>
            )
          case 'boolean':
            return (
              <div key={f.id} className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
                <span className="text-[15px] font-medium">{fieldLabel(f)}</span>
                <Switch checked={v === true} onChange={(x) => onChange(f.id, x)} label={fieldLabel(f)} />
              </div>
            )
          case 'date':
            return (
              <Field key={f.id} label={label} htmlFor={`attr-${f.id}`}>
                <Input id={`attr-${f.id}`} type="date" value={typeof v === 'string' ? v : ''} onChange={(e) => onChange(f.id, e.target.value || undefined)} />
              </Field>
            )
          case 'number':
            return (
              <Field key={f.id} label={label} htmlFor={`attr-${f.id}`}>
                <Input
                  id={`attr-${f.id}`}
                  inputMode="decimal"
                  enterKeyHint="done"
                  value={v === undefined ? '' : String(v)}
                  onChange={(e) => {
                    const s = e.target.value.replace(',', '.')
                    if (s === '') return onChange(f.id, undefined)
                    if (/^-?\d*\.?\d*$/.test(s)) onChange(f.id, s.endsWith('.') || s === '-' ? s : Number(s))
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              </Field>
            )
          default:
            return (
              <Field key={f.id} label={label} htmlFor={`attr-${f.id}`}>
                <Input
                  id={`attr-${f.id}`}
                  value={typeof v === 'string' ? v : ''}
                  maxLength={200}
                  enterKeyHint="done"
                  onChange={(e) => onChange(f.id, e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
              </Field>
            )
        }
  }
}
