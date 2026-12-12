import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { AmountInput } from '@/components/common/AmountInput'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { IconBadge } from '@/components/common/icons'
import { useAccounts } from '@/hooks/useData'
import { IconColorPicker } from '@/components/common/IconColorPicker'
import { useToast } from '@/app/ToastProvider'
import { useSettings } from '@/app/SettingsProvider'
import { toUserMessage } from '@/db/errors'
import { ACCOUNT_TYPES, deleteAccount, saveAccount } from '@/services/accounts/accountService'
import type { Account, AccountType, CurrencyCode } from '@/types/domain'
import { todayISO } from '@/utils/dates'
import { newId } from '@/utils/ids'
import { CURRENCY_CODES } from '@/utils/money'
import { t } from '@/i18n'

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
  const accounts = useAccounts()
  // New accounts get a color no other account uses, so the account stripe in lists tells them apart.
  const [pickedColor, setColor] = useState<string | null>(edit?.color ?? null)
  const color = pickedColor ?? nextAccountColor(accounts ?? [])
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
      toast(edit ? t('acc.updated') : t('acc.created'))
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
      toast(t('acc.deleted'))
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
        title={edit ? t('acc.edit') : t('acc.new')}
        footer={
          <div className="flex gap-2">
            {edit && (
              <Button variant="danger" size="lg" className="w-14 px-0" aria-label={t('acc.deleteConfirm')} onClick={() => setConfirm(true)}>
                <Trash2 />
              </Button>
            )}
            <Button size="lg" className="flex-1" disabled={!name.trim() || saving} onClick={save}>
              {saving ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <div className="flex items-center gap-3">
            <IconBadge icon={icon} color={color} size="lg" />
            <Input aria-label={t('acc.name')} placeholder={t('acc.namePlaceholder')} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('acc.type')} htmlFor="acc-type">
              <Select
                id="acc-type"
                value={type}
                onChange={(e) => {
                  const t = e.target.value as AccountType
                  if (!edit && icon === TYPE_ICON[type]) setIcon(TYPE_ICON[t])
                  setType(t)
                }}
              >
                {ACCOUNT_TYPES.map((k) => (
                  <option key={k} value={k}>
                    {t(`acc.types.${k}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t('acc.currency')} htmlFor="acc-cur">
              <Select id="acc-cur" value={currency} onChange={(e) => { setCurrency(e.target.value as CurrencyCode); setOpening(null) }}>
                {CURRENCY_CODES.map((c) => (
                  <option key={c} value={c}>
                    {c} · {t(`currency.${c}`)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="rounded-2xl bg-surface p-4">
            <p className="text-center text-[13px] font-medium text-muted">{isCard ? t('acc.openingDebt') : t('acc.opening')}</p>
            <AmountInput value={opening} onChange={setOpening} currency={currency} allowNegative={!isCard} />
            <div className="mt-2">
              <Field label={t('acc.openingDate')} htmlFor="acc-date" hint={t('acc.openingDateHint')}>
                <Input id="acc-date" type="date" value={openingDate} onChange={(e) => setOpeningDate(e.target.value)} />
              </Field>
            </div>
          </div>
          {isCard && <p className="text-xs text-muted">{t('acc.cardNote')}</p>}
          {currency !== settings.primaryCurrency && (
            <p className="text-xs text-warning">{t('acc.fxNote', { currency: settings.primaryCurrency })}</p>
          )}
          <IconColorPicker icon={icon} color={color} onIcon={setIcon} onColor={setColor} />
          {edit && (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div>
                <p className="text-[15px] font-medium">{t('acc.active')}</p>
                <p className="text-xs text-muted">{t('acc.activeHint')}</p>
              </div>
              <Switch checked={isActive} onChange={setIsActive} label={t('acc.active')} />
            </div>
          )}
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title={t('acc.deleteTitle')}
        text={t('acc.deleteText')}
        confirmLabel={t('acc.deleteConfirm')}
        onConfirm={remove}
      />
    </>
  )
}

const ACCOUNT_COLORS = ['#2563eb', '#16a34a', '#f97316', '#a855f7', '#ec4899', '#14b8a6', '#ca8a04', '#ef4444', '#6366f1', '#0ea5e9', '#65a30d', '#64748b']

function nextAccountColor(accounts: Account[]): string {
  const used = new Set(accounts.map((a) => a.color))
  return ACCOUNT_COLORS.find((c) => !used.has(c)) ?? ACCOUNT_COLORS[accounts.length % ACCOUNT_COLORS.length]
}
