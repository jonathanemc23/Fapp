import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2, Wallet } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select, Textarea } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { AmountInput } from '@/components/common/AmountInput'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { EmptyState } from '@/components/common/EmptyState'
import { IconBadge } from '@/components/common/icons'
import { useAccounts, useCategories } from '@/hooks/useData'
import { useToast } from '@/app/ToastProvider'
import { toUserMessage } from '@/db/errors'
import { deleteTransaction, saveTransaction } from '@/services/transactions/transactionService'
import type { Transaction } from '@/types/domain'
import { todayISO } from '@/utils/dates'
import { newId } from '@/utils/ids'
import { cn } from '@/utils/cn'

type Kind = 'expense' | 'income'

/** Remembers the last account used, so quick entry needs one tap less. Not financial data. */
const LAST_ACCOUNT_KEY = 'fapp:lastAccountId'

export function TransactionSheet({
  open,
  onOpenChange,
  edit,
  defaultAccountId,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  edit?: Transaction
  defaultAccountId?: string
}) {
  const accounts = useAccounts()
  const categories = useCategories()
  const toast = useToast()
  const navigate = useNavigate()

  // The id is fixed when the sheet opens, so a repeated "Guardar" can never create a duplicate.
  const [id] = useState(() => edit?.id ?? newId())
  const [type, setType] = useState<Kind>(edit?.type === 'income' ? 'income' : 'expense')
  const [amount, setAmount] = useState<number | null>(edit?.amount ?? null)
  const [categoryId, setCategoryId] = useState<string | null>(edit?.categoryId ?? null)
  const [accountId, setAccountId] = useState<string | null>(edit?.accountId ?? defaultAccountId ?? localStorage.getItem(LAST_ACCOUNT_KEY))
  const [date, setDate] = useState(edit?.date ?? todayISO())
  const [description, setDescription] = useState(edit?.description ?? '')
  const [notes, setNotes] = useState(edit?.notes ?? '')
  const [showNotes, setShowNotes] = useState(!!edit?.notes)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const usableAccounts = useMemo(
    () => (accounts ?? []).filter((a) => a.isActive || a.id === edit?.accountId),
    [accounts, edit?.accountId],
  )
  const selectedAccountId = usableAccounts.find((a) => a.id === accountId)?.id ?? usableAccounts[0]?.id ?? null
  const account = usableAccounts.find((a) => a.id === selectedAccountId)
  const currency = account?.currency ?? 'COP'

  const visibleCategories = useMemo(
    () => (categories ?? []).filter((c) => c.kind === type && (c.isActive || c.id === edit?.categoryId)),
    [categories, type, edit?.categoryId],
  )

  const canSave = !!amount && amount > 0 && !!categoryId && !!selectedAccountId && !!date && !saving

  async function handleSave() {
    if (!canSave) return
    setSaving(true)
    try {
      await saveTransaction({
        id,
        type,
        amount: amount!,
        accountId: selectedAccountId!,
        categoryId,
        date,
        description,
        notes: showNotes ? notes : '',
      })
      localStorage.setItem(LAST_ACCOUNT_KEY, selectedAccountId!)
      toast(edit ? 'Movimiento actualizado' : type === 'income' ? 'Ingreso guardado' : 'Gasto guardado')
      onOpenChange(false)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    try {
      await deleteTransaction(id)
      toast('Movimiento eliminado')
      setConfirmDelete(false)
      onOpenChange(false)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    }
  }

  const noAccounts = accounts !== undefined && usableAccounts.length === 0
  const readOnlyType = edit && (edit.type === 'transfer' || edit.type === 'refund')

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={edit ? 'Editar movimiento' : 'Nuevo movimiento'}
        footer={
          noAccounts || readOnlyType ? undefined : (
            <div className="flex gap-2">
              {edit && (
                <Button variant="danger" size="lg" className="w-14 px-0" aria-label="Eliminar" onClick={() => setConfirmDelete(true)}>
                  <Trash2 />
                </Button>
              )}
              <Button size="lg" className="flex-1" disabled={!canSave} onClick={handleSave}>
                {saving ? 'Guardando…' : 'Guardar'}
              </Button>
            </div>
          )
        }
      >
        {noAccounts ? (
          <EmptyState
            icon={Wallet}
            title="Primero crea una cuenta"
            text="Los movimientos se registran en una cuenta, por ejemplo Efectivo o tu cuenta de ahorros."
            action={
              <Button
                onClick={() => {
                  onOpenChange(false)
                  navigate('/mas/cuentas?nueva=1')
                }}
              >
                Crear cuenta
              </Button>
            }
          />
        ) : readOnlyType ? (
          <p className="py-6 text-sm text-muted">Las transferencias y reembolsos se podrán editar en la Fase 2.</p>
        ) : (
          <div className="space-y-5 pb-2">
            <Segmented
              value={type}
              onChange={(v) => {
                setType(v)
                setCategoryId(null)
              }}
              options={[
                { value: 'expense', label: 'Gasto', activeClass: 'text-negative' },
                { value: 'income', label: 'Ingreso', activeClass: 'text-positive' },
              ]}
            />

            <AmountInput value={amount} onChange={setAmount} currency={currency} autoFocus={!edit} tone={type} className="py-2" />

            <div>
              <p className="mb-2 text-[13px] font-medium text-muted">Categoría</p>
              <div className="grid grid-cols-4 gap-2">
                {visibleCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryId(c.id)}
                    aria-pressed={categoryId === c.id}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 transition',
                      categoryId === c.id ? 'border-primary bg-primary/8' : 'border-transparent bg-surface',
                    )}
                  >
                    <IconBadge icon={c.icon} color={c.color} size="sm" />
                    <span className="w-full truncate text-center text-[11px] font-medium">{c.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Cuenta" htmlFor="tx-account">
                <Select id="tx-account" value={selectedAccountId ?? ''} onChange={(e) => {
                    const next = usableAccounts.find((a) => a.id === e.target.value)
                    if (next && next.currency !== currency) setAmount(null)
                    setAccountId(e.target.value)
                  }}>
                  {usableAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                      {a.currency !== 'COP' ? ` (${a.currency})` : ''}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Fecha" htmlFor="tx-date">
                <Input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </Field>
            </div>

            <Field label="Descripción (opcional)" htmlFor="tx-desc">
              <Input
                id="tx-desc"
                value={description}
                maxLength={120}
                placeholder={type === 'income' ? 'Ej. Pago quincena' : 'Ej. Mercado Éxito'}
                onChange={(e) => setDescription(e.target.value)}
                enterKeyHint="done"
              />
            </Field>

            {showNotes ? (
              <Field label="Notas" htmlFor="tx-notes">
                <Textarea id="tx-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            ) : (
              <button type="button" className="text-sm font-medium text-primary" onClick={() => setShowNotes(true)}>
                + Agregar nota
              </button>
            )}
          </div>
        )}
      </Sheet>
      <ConfirmSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="¿Eliminar movimiento?"
        text="Se eliminará de forma permanente y los saldos se recalcularán. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        onConfirm={handleDelete}
      />
    </>
  )
}
