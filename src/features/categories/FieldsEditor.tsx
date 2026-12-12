import { useState } from 'react'
import { ChevronRight, CornerDownRight, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { t } from '@/i18n'
import { fieldLabel, optionLabel } from '@/i18n/fields'
import type { CategoryField, FieldType } from '@/types/domain'
import { newId } from '@/utils/ids'

const TYPES: FieldType[] = ['text', 'number', 'select', 'boolean', 'date']

/** Lets a category define the extra fields asked for when recording in it. */
export function FieldsEditor({
  fields,
  onChange,
  inherited,
  inheritedFrom,
}: {
  fields: CategoryField[]
  onChange: (f: CategoryField[]) => void
  inherited: CategoryField[]
  inheritedFrom?: string
}) {
  const [openId, setOpenId] = useState<string | null>(null)
  // Changing a field's type or removing it un-links the fields that depended on it.
  const unlink = (list: CategoryField[], id: string) => list.map((f) => (f.showIf?.fieldId === id ? { ...f, showIf: undefined } : f))
  const update = (id: string, patch: Partial<CategoryField>) => {
    const next = fields.map((f) => (f.id === id ? { ...f, ...patch } : f))
    onChange(patch.type ? unlink(next, id) : next)
  }
  // A follow-up question goes right after its question (and that question's other follow-ups).
  const addFollowUp = (ctrl: CategoryField, value: string | boolean) => {
    const f: CategoryField = { id: newId(), label: '', type: 'text', required: false, showIf: { fieldId: ctrl.id, value } }
    let at = fields.findIndex((x) => x.id === ctrl.id)
    fields.forEach((x, i) => x.showIf?.fieldId === ctrl.id && (at = Math.max(at, i)))
    const next = [...fields]
    next.splice(at + 1, 0, f)
    onChange(next)
    setOpenId(f.id)
  }

  return (
    <div>
      <p className="mb-1 text-[13px] font-medium text-muted">{t('fields.title')}</p>
      <p className="mb-2 text-xs text-faint">{t('fields.hint')}</p>
      <div className="divide-y divide-border overflow-hidden rounded-2xl bg-surface">
        {inherited.map((f) => (
          <div key={f.id} className="flex items-center gap-2 px-4 py-3 text-sm text-muted">
            <span className="flex-1 truncate">{fieldLabel(f)}</span>
            <span className="text-xs">{t('fields.inherited', { name: inheritedFrom ?? '' })}</span>
          </div>
        ))}
        {fields.map((f) =>
          openId === f.id ? (
            <FieldForm
              key={f.id}
              field={f}
              followUps={fields.filter((x) => x.showIf?.fieldId === f.id)}
              canAdd={fields.length < 10}
              onAddFollowUp={(v) => addFollowUp(f, v)}
              controllers={[...inherited, ...fields].filter((c) => c.id !== f.id && (c.type === 'boolean' || c.type === 'select') && c.showIf?.fieldId !== f.id)}
              onPatch={(p) => update(f.id, p)}
              onRemove={() => {
                onChange(unlink(fields.filter((x) => x.id !== f.id), f.id))
                setOpenId(null)
              }}
              onDone={() => setOpenId(null)}
            />
          ) : (
            <button key={f.id} type="button" onClick={() => setOpenId(f.id)} className={`flex w-full items-center gap-2 py-3 pr-4 text-left ${f.showIf ? 'pl-9' : 'pl-4'}`}>
              {f.showIf && <CornerDownRight className="-ml-5 size-4 shrink-0 text-faint" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{fieldLabel(f) || '—'}</span>
                <span className="block truncate text-xs text-muted">
                  {t(`fields.type.${f.type}`)} · {f.required ? t('fields.required') : t('fields.optional')}
                  {f.showIf ? ` · ${conditionLabel(f.showIf, [...inherited, ...fields])}` : ''}
                  {f.type === 'select' && f.options?.length ? ` · ${f.options.map((o) => optionLabel(f, o)).join(', ')}` : ''}
                </span>
              </span>
              <ChevronRight className="size-4 text-faint" />
            </button>
          ),
        )}
        {fields.length < 10 && (
          <button
            type="button"
            onClick={() => {
              const f: CategoryField = { id: newId(), label: '', type: 'text', required: false }
              onChange([...fields, f])
              setOpenId(f.id)
            }}
            className="flex w-full items-center gap-2 px-4 py-3 text-[14px] font-medium text-primary"
          >
            <Plus className="size-4" /> {t('fields.add')}
          </button>
        )}
      </div>
    </div>
  )
}

/** "When For someone else is Yes" */
function conditionLabel(cond: NonNullable<CategoryField['showIf']>, all: CategoryField[]): string {
  const ctrl = all.find((c) => c.id === cond.fieldId)
  if (!ctrl) return ''
  const value = ctrl.type === 'boolean' ? (cond.value ? t('fields.yes') : t('fields.no')) : optionLabel(ctrl, String(cond.value))
  return t('fields.whenIs', { field: fieldLabel(ctrl), value })
}

function FieldForm({
  field,
  followUps,
  canAdd,
  onAddFollowUp,
  controllers,
  onPatch,
  onRemove,
  onDone,
}: {
  field: CategoryField
  followUps: CategoryField[]
  canAdd: boolean
  onAddFollowUp: (value: string | boolean) => void
  controllers: CategoryField[]
  onPatch: (p: Partial<CategoryField>) => void
  onRemove: () => void
  onDone: () => void
}) {
  const [option, setOption] = useState('')
  const [followOption, setFollowOption] = useState('')
  const addOption = () => {
    const v = option.trim()
    if (!v || field.options?.includes(v)) return
    onPatch({ options: [...(field.options ?? []), v] })
    setOption('')
  }
  return (
    <div className="space-y-3 bg-surface-2/50 px-4 py-4">
      <Field label={t('fields.label')} htmlFor={`fl-${field.id}`}>
        <Input
          id={`fl-${field.id}`}
          value={fieldLabel(field)}
          placeholder={t('fields.labelPlaceholder')}
          maxLength={40}
          // Renaming a built-in field turns it into a custom label.
          onChange={(e) => onPatch({ label: e.target.value, labelEdited: true })}
        />
      </Field>
      <Field label={t('fields.type')} htmlFor={`ft-${field.id}`}>
        <Select id={`ft-${field.id}`} value={field.type} onChange={(e) => onPatch({ type: e.target.value as FieldType })}>
          {TYPES.map((ty) => (
            <option key={ty} value={ty}>
              {t(`fields.type.${ty}`)}
            </option>
          ))}
        </Select>
      </Field>
      {field.type === 'select' && (
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-muted">{t('fields.options')}</p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {(field.options ?? []).map((o) => (
              <span key={o} className="inline-flex items-center gap-1 rounded-full bg-surface py-1 pr-1.5 pl-3 text-[13px]">
                {optionLabel(field, o)}
                <button
                  type="button"
                  aria-label={`${t('common.delete')} ${o}`}
                  onClick={() => onPatch({ options: field.options!.filter((x) => x !== o) })}
                  className="grid size-5 place-items-center rounded-full text-muted"
                >
                  <X className="size-3.5" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Input
              value={option}
              placeholder={t('fields.optionPlaceholder')}
              maxLength={40}
              enterKeyHint="done"
              onChange={(e) => setOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addOption()
                }
              }}
              className="h-11"
            />
            <Button variant="secondary" className="h-11" onClick={addOption} disabled={!option.trim()}>
              {t('fields.addOption')}
            </Button>
          </div>
        </div>
      )}
      {field.type === 'boolean' && (
        <div className="rounded-xl bg-surface p-3">
          <p className="text-[13px] font-medium">{t('fields.followUpTitle')}</p>
          <p className="mb-2 text-xs text-faint">{t('fields.followUpHint')}</p>
          {followUps.map((f) => (
            <p key={f.id} className="flex items-center gap-1.5 py-1 text-sm text-muted">
              <CornerDownRight className="size-3.5" /> {fieldLabel(f) || '—'}
              <span className="text-xs text-faint">· {f.showIf?.value ? t('fields.yes') : t('fields.no')}</span>
            </p>
          ))}
          {canAdd && (
            <div className="mt-1 flex flex-wrap gap-2">
              <Button variant="secondary" className="h-9 text-[13px]" onClick={() => onAddFollowUp(true)} disabled={!fieldLabel(field).trim()}>
                <Plus className="size-4" /> {t('fields.followUpIf', { value: t('fields.yes') })}
              </Button>
              <Button variant="secondary" className="h-9 text-[13px]" onClick={() => onAddFollowUp(false)} disabled={!fieldLabel(field).trim()}>
                <Plus className="size-4" /> {t('fields.followUpIf', { value: t('fields.no') })}
              </Button>
            </div>
          )}
        </div>
      )}
      {field.type === 'select' && (field.options?.length ?? 0) > 0 && (
        <div className="rounded-xl bg-surface p-3">
          <p className="text-[13px] font-medium">{t('fields.followUpTitle')}</p>
          <p className="mb-2 text-xs text-faint">{t('fields.followUpHintList')}</p>
          {followUps.map((f) => (
            <p key={f.id} className="flex items-center gap-1.5 py-1 text-sm text-muted">
              <CornerDownRight className="size-3.5" /> {fieldLabel(f) || '—'}
              <span className="text-xs text-faint">· {optionLabel(field, String(f.showIf?.value))}</span>
            </p>
          ))}
          {canAdd && (
            <div className="mt-1 flex gap-2">
              <Select aria-label={t('fields.options')} value={followOption || field.options![0]} onChange={(e) => setFollowOption(e.target.value)} className="h-9 flex-1 text-[13px]">
                {field.options!.map((o) => (
                  <option key={o} value={o}>
                    {optionLabel(field, o)}
                  </option>
                ))}
              </Select>
              <Button variant="secondary" className="h-9 text-[13px]" onClick={() => onAddFollowUp(followOption && field.options!.includes(followOption) ? followOption : field.options![0])} disabled={!fieldLabel(field).trim()}>
                <Plus className="size-4" /> {t('fields.followUpAdd')}
              </Button>
            </div>
          )}
        </div>
      )}
      {controllers.length > 0 && field.showIf && (
        <Field label={t('fields.showWhen')} htmlFor={`fc-${field.id}`} hint={field.showIf ? t('fields.showWhenHint') : undefined}>
          <Select
            id={`fc-${field.id}`}
            value={field.showIf ? JSON.stringify([field.showIf.fieldId, field.showIf.value]) : ''}
            onChange={(e) => {
              if (!e.target.value) return onPatch({ showIf: undefined })
              const [fieldId, value] = JSON.parse(e.target.value) as [string, string | boolean]
              onPatch({ showIf: { fieldId, value } })
            }}
          >
            <option value="">{t('fields.always')}</option>
            {controllers.flatMap((c) =>
              (c.type === 'boolean' ? [true] : (c.options ?? [])).map((v) => (
                <option key={`${c.id}-${String(v)}`} value={JSON.stringify([c.id, v])}>
                  {conditionLabel({ fieldId: c.id, value: v }, controllers)}
                </option>
              )),
            )}
          </Select>
        </Field>
      )}
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-medium">{t('fields.required')}</span>
        <Switch checked={field.required} onChange={(v) => onPatch({ required: v })} label={t('fields.required')} />
      </div>
      <p className="text-xs text-faint">{t('fields.removeNote')}</p>
      <div className="flex gap-2">
        <Button variant="danger" className="flex-1" onClick={onRemove}>
          <Trash2 /> {t('fields.remove')}
        </Button>
        <Button variant="secondary" className="flex-1" onClick={onDone} disabled={!fieldLabel(field).trim()}>
          {t('fields.done')}
        </Button>
      </div>
    </div>
  )
}
