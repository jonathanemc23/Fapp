import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { IconBadge } from '@/components/common/icons'
import { IconColorPicker } from '@/components/common/IconColorPicker'
import { useToast } from '@/app/ToastProvider'
import { toUserMessage } from '@/db/errors'
import { deleteCategory, saveCategory } from '@/services/categories/categoryService'
import type { Category, CategoryKind } from '@/types/domain'
import { newId } from '@/utils/ids'

export function CategorySheet({
  open,
  onOpenChange,
  edit,
  defaultKind,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  edit?: Category
  defaultKind: CategoryKind
}) {
  const toast = useToast()
  const [id] = useState(() => edit?.id ?? newId())
  const [name, setName] = useState(edit?.name ?? '')
  const [kind, setKind] = useState<CategoryKind>(edit?.kind ?? defaultKind)
  const [icon, setIcon] = useState(edit?.icon ?? 'ellipsis')
  const [color, setColor] = useState(edit?.color ?? '#6366f1')
  const [isActive, setIsActive] = useState(edit?.isActive ?? true)
  const [confirm, setConfirm] = useState(false)

  async function save() {
    try {
      await saveCategory({ id, name, kind, icon, color, isActive })
      toast(edit ? 'Categoría actualizada' : 'Categoría creada')
      onOpenChange(false)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    }
  }
  async function remove() {
    try {
      await deleteCategory(id)
      toast('Categoría eliminada')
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
        title={edit ? 'Editar categoría' : 'Nueva categoría'}
        footer={
          <div className="flex gap-2">
            {edit && (
              <Button variant="danger" size="lg" className="w-14 px-0" aria-label="Eliminar categoría" onClick={() => setConfirm(true)}>
                <Trash2 />
              </Button>
            )}
            <Button size="lg" className="flex-1" disabled={!name.trim()} onClick={save}>
              Guardar
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          {!edit && (
            <Segmented
              value={kind}
              onChange={setKind}
              options={[
                { value: 'expense', label: 'Gasto' },
                { value: 'income', label: 'Ingreso' },
              ]}
            />
          )}
          <div className="flex items-center gap-3">
            <IconBadge icon={icon} color={color} size="lg" />
            <Input aria-label="Nombre de la categoría" placeholder="Nombre" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} autoFocus={!edit} />
          </div>
          <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
          {edit && (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">Categoría activa</p>
                <p className="text-xs text-muted">Las inactivas se ocultan al registrar, pero conservan su historial.</p>
              </div>
              <Switch checked={isActive} onChange={setIsActive} label="Categoría activa" />
            </div>
          )}
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Eliminar categoría?"
        text="Solo se pueden eliminar categorías sin movimientos. Si tiene historial, desactívala."
        confirmLabel="Eliminar categoría"
        onConfirm={remove}
      />
    </>
  )
}
