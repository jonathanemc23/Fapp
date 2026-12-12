import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { AmountInput } from '@/components/common/AmountInput'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { IconBadge } from '@/components/common/icons'
import { IconColorPicker } from '@/components/common/IconColorPicker'
import { useToast } from '@/app/ToastProvider'
import { useSettings } from '@/app/SettingsProvider'
import { toUserMessage } from '@/db/errors'
import { ACCOUNT_TYPE_LABELS, deleteAccount, saveAccount } from '@/services/accounts/accountService'
import type { Account, AccountType, CurrencyCode } from '@/types/domain'
import { todayISO } from '@/utils/dates'
import { newId } from '@/utils/ids'
import { CURRENCIES, CURRENCY_CODES } from '@/utils/money'

const TYPE_ICON: Record<AccountType, string> = {
  cash: 'banknote',
  checking: 'landmark',
  savings: 'piggy-bank',
  wallet: 'smartphone',
  credit_card: 'credit-card',
  other: 'wallet',
}

export function AccountSheet({ open, onOpenChange, edit }: { open: boolean; onOpenChange: (o: boolean) => void; edit?: Account }) {
  const toast = useToast()
  const settings = useSettings()
  const [id] = useState(() => edit?.id ?? newId())
  const [name, setName] = useState(edit?.name ?? '')
  const [type, setType] = useState<AccountType>(edit?.type ?? 'savings')
  const [currency, setCurrency] = useState<CurrencyCode>(edit?.currency ?? settings.primaryCurrency)
  // For credit cards the user types the debt as a positive number; it is stored negative.
  const isCard = type === 'credit_card'
  const [opening, setOpening] = useState<number | null>(
    edit ? (edit.type === 'credit_card' ? -edit.openingBalance : edit.openingBalance) : null,
  )
  const [openingDate, setOpeningDate] = useState(edit?.openingDate ?? todayISO())
  const [icon, setIcon] = useState(edit?.icon ?? TYPE_ICON.savings)
  const [color, setColor] = useState(edit?.color ?? '#2563eb')
  const [isActive, setIsActive] = useState(edit?.isActive ?? true)
  const [saving, setSaving] = useState(false)
  const [confirm, setConfirm] = useState(false)

  async function save() {
    setSaving(true)
    try {
      const value = opening ?? 0
      await saveAccount({
        id,
        name,
        type,
        currency,
        openingBalance: isCard ? -Math.abs(value) : value,
        openingDate,
        isActive,
        icon,
        color,
      })
      toast(edit ? 'Cuenta actualizada' : 'Cuenta creada')
      onOpenChange(false)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    try {
      await deleteAccount(id)
      toast('Cuenta eliminada')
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
        title={edit ? 'Editar cuenta' : 'Nueva cuenta'}
        footer={
          <div className="flex gap-2">
            {edit && (
              <Button variant="danger" size="lg" className="w-14 px-0" aria-label="Eliminar cuenta" onClick={() => setConfirm(true)}>
                <Trash2 />
              </Button>
            )}
            <Button size="lg" className="flex-1" disabled={!name.trim() || saving} onClick={save}>
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <div className="flex items-center gap-3">
            <IconBadge icon={icon} color={color} size="lg" />
            <Input aria-label="Nombre de la cuenta" placeholder="Ej. Bancolombia ahorros" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoFocus={!edit} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Tipo" htmlFor="acc-type">
              <Select
                id="acc-type"
                value={type}
                onChange={(e) => {
                  const t = e.target.value as AccountType
                  if (!edit && icon === TYPE_ICON[type]) setIcon(TYPE_ICON[t])
                  setType(t)
                }}
              >
                {Object.entries(ACCOUNT_TYPE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Moneda" htmlFor="acc-cur">
              <Select id="acc-cur" value={currency} onChange={(e) => { setCurrency(e.target.value as CurrencyCode); setOpening(null) }}>
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c} · {CURRENCIES[c].label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-center text-[13px] font-medium text-muted">{isCard ? 'Deuda actual de la tarjeta' : 'Saldo inicial'}</p>
            <AmountInput value={opening} onChange={setOpening} currency={currency} allowNegative={!isCard} />
            <div className="mt-2">
              <Field label="Fecha del saldo inicial" htmlFor="acc-date" hint="Los movimientos anteriores a esta fecha ya están incluidos en el saldo inicial.">
                <Input id="acc-date" type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
              </Field>
            </div>
          </div>
          {isCard && <p className="text-xs text-muted">Cupo, fechas de corte y pago llegan en la Fase 2. Las compras se registran como gastos en esta cuenta.</p>}
          {currency !== settings.primaryCurrency && (
            <p className="text-xs text-warning">Los totales en {settings.primaryCurrency} solo incluirán esta cuenta cuando definas una tasa de cambio (Fase 2).</p>
          )}
          <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
          {edit && (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">Cuenta activa</p>
                <p className="text-xs text-muted">Las cuentas inactivas no aparecen al registrar movimientos.</p>
              </div>
              <Switch checked={isActive} onChange={setIsActive} label="Cuenta activa" />
            </div>
          )}
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Eliminar cuenta?"
        text="Solo se pueden eliminar cuentas sin movimientos. Si tiene historial, desactívala para conservarlo."
        confirmLabel="Eliminar cuenta"
        onConfirm={remove}
      />
    </>
  )
}
