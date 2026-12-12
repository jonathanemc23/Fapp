import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { IconBadge } from '@/components/common/icons'
import { IconColorPicker } from '@/components/common/IconColorPicker'
import { useToast } from '@/app/ToastProvider'
import { useCategories } from '@/hooks/useData'
import { toUserMessage } from '@/db/errors'
import { deleteCategory, saveCategory } from '@/services/categories/categoryService'
import type { Category, CategoryField, CategoryKind } from '@/types/domain'
import { FieldsEditor } from './FieldsEditor'
import { newId } from '@/utils/ids'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'

export function CategorySheet({
  open,
  onOpenChange,
  edit,
  defaultKind,
  defaultParentId,
  defaultColor,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  edit?: Category
  defaultKind: CategoryKind
  defaultParentId?: string
  defaultColor?: string
}) {
  const categories = useCategories()
  const toast = useToast()
  const [id] = useState(() => edit?.id ?? newId())
  const originalName = edit ? categoryName(edit) : ''
  const [name, setName] = useState(originalName)
  const [kind, setKind] = useState<CategoryKind>(edit?.kind ?? defaultKind)
  const [icon, setIcon] = useState(edit?.icon ?? 'ellipsis')
  const [color, setColor] = useState(edit?.color ?? defaultColor ?? '#6366f1')
  const [isActive, setIsActive] = useState(edit?.isActive ?? true)
  const [parentId, setParentId] = useState<string>(edit?.parentId ?? defaultParentId ?? '')
  const [fields, setFields] = useState<CategoryField[]>(edit?.fields ?? [])
  const parent = categories?.find((c) => c.id === parentId)
  const hasChildren = !!edit && !!categories?.some((c) => c.parentId === edit.id)
  const parentOptions = (categories ?? []).filter((c) => !c.parentId && c.kind === kind && c.id !== edit?.id)

  const [confirm, setConfirm] = useState(false)

  async function save() {
    try {
      // Renaming a built-in category turns it into a custom one with a fixed name.
      const systemKey = edit?.systemKey && name.trim() === originalName ? edit.systemKey : null
      await saveCategory({ id, name, kind, icon, color, isActive, systemKey, parentId: parentId || null, fields: fields.filter((f) => f.label.trim()) })
      toast(edit ? t('cat.updated') : t('cat.created'))
      onOpenChange(false)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    }
  }
  async function remove() {
    try {
      await deleteCategory(id)
      toast(t('cat.deleted'))
      setConfirm(false)
      onOpenChange(false)
    } catch (e) {
      setConfirm(false)
      toast(toUserMessage(e), 'error')
    }
  }

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={edit ? t('cat.edit') : parentId ? t('cat.newSub') : t('cat.new')}
        footer={
          <div className="flex gap-2">
            {edit && (
              <Button variant="danger" size="lg" className="w-14 px-0" aria-label={t('cat.deleteConfirm')} onClick={() => setConfirm(true)}>
                <Trash2 />
              </Button>
            )}
            <Button size="lg" className="flex-1" disabled={!name.trim()} onClick={save}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          {!edit && !defaultParentId && (
            <Segmented
              value={kind}
              onChange={(k) => {
                setKind(k)
                setParentId('')
              }}
              options={[
                { value: 'expense', label: t('cat.expense') },
                { value: 'income', label: t('cat.income') },
              ]}
            />
          )}
          <div className="flex items-center gap-3">
            <IconBadge icon={icon} color={color} size="lg" />
            <Input aria-label={t('cat.name')} placeholder={t('cat.namePlaceholder')} value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </div>
          {!hasChildren && (
            <Field label={t('cat.parent')} htmlFor="cat-parent">
              <Select
                id="cat-parent"
                value={parentId}
                onChange={(e) => {
                  setParentId(e.target.value)
                  const p = categories?.find((c) => c.id === e.target.value)
                  if (p && !edit) setColor(p.color)
                }}
              >
                <option value="">{t('cat.parentNone')}</option>
                {parentOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {categoryName(c)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <FieldsEditor fields={fields} onChange={setFields} inherited={parent?.fields ?? []} inheritedFrom={parent ? categoryName(parent) : undefined} />
          <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
          {edit && (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">{t('cat.active')}</p>
                <p className="text-xs text-muted">{t('cat.activeHint')}</p>
              </div>
              <Switch checked={isActive} onChange={setIsActive} label={t('cat.active')} />
            </div>
          )}
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title={t('cat.deleteTitle')}
        text={t('cat.deleteText')}
        confirmLabel={t('cat.deleteConfirm')}
        onConfirm={remove}
      />
    </>
  )
}
