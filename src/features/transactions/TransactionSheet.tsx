import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2, TriangleAlert, Wallet } from 'lucide-react'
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
import type { AttributeValue, Transaction } from '@/types/domain'
import { fieldsFor, isEmptyValue, visibleFields } from '@/services/categories/fields'
import { AttributeFields } from './AttributeFields'
import { formatDate, todayISO } from '@/utils/dates'
import { newId } from '@/utils/ids'
import { cn } from '@/utils/cn'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'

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
  const [attributes, setAttributes] = useState<Record<string, AttributeValue>>(edit?.attributes ?? {})
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const usableAccounts = useMemo(
    () => (accounts ?? []).filter((a) => a.isActive || a.id === edit?.accountId),
    [accounts, edit?.accountId],
  )
  const selectedAccountId = usableAccounts.find((a) => a.id === accountId)?.id ?? usableAccounts[0]?.id ?? null
  const account = usableAccounts.find((a) => a.id === selectedAccountId)
  const currency = account?.currency ?? 'COP'

  const editCategory = categories?.find((c) => c.id === edit?.categoryId)
  const keepId = editCategory?.parentId ?? editCategory?.id
  // Main categories in the grid; subcategories of the chosen one appear below it.
  const visibleCategories = useMemo(
    () => (categories ?? []).filter((c) => c.kind === type && !c.parentId && (c.isActive || c.id === keepId)),
    [categories, type, keepId],
  )
  const selected = categories?.find((c) => c.id === categoryId)
  const mainId = selected?.parentId ?? selected?.id ?? null
  const subcategories = useMemo(
    () => (categories ?? []).filter((c) => mainId && c.parentId === mainId && (c.isActive || c.id === edit?.categoryId)),
    [categories, mainId, edit?.categoryId],
  )

  const fields = useMemo(() => fieldsFor(selected, categories ?? []), [selected, categories])
  const shownFields = useMemo(() => visibleFields(fields, attributes), [fields, attributes])
  const missingRequired = shownFields.some((f) => f.required && f.type !== 'boolean' && isEmptyValue(attributes[f.id]))
  const setAttr = (id: string, v: AttributeValue | undefined) =>
    setAttributes((a) => {
      const next = { ...a }
      if (v === undefined || v === '') delete next[id]
      else next[id] = v
      return next
    })

  // Balances only count movements from the account's opening date up to today; say so instead of ignoring it silently.
  const selectedAccount = usableAccounts.find((a) => a.id === selectedAccountId)
  const dateNote = !date || !selectedAccount
    ? null
    : date < selectedAccount.openingDate
      ? t('sheet.beforeOpening', { name: selectedAccount.name, date: formatDate(selectedAccount.openingDate) })
      : date > todayISO()
        ? t('sheet.futureDate')
        : null
  const canSave = !!amount && amount > 0 && !!categoryId && !!selectedAccountId && !!date && !missingRequired && !saving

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
        attributes: Object.fromEntries(Object.entries(attributes).filter(([k]) => shownFields.some((f) => f.id === k))),
      })
      localStorage.setItem(LAST_ACCOUNT_KEY, selectedAccountId!)
      toast(edit ? t('sheet.updated') : type === 'income' ? t('sheet.savedIncome') : t('sheet.savedExpense'))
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
      toast(t('sheet.deleted'))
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
        title={edit ? t('sheet.edit') : t('sheet.new')}
        footer={
          noAccounts || readOnlyType ? undefined : (
            <div className="flex gap-2">
              {edit && (
                <Button variant="danger" size="lg" className="w-14 px-0" aria-label={t('common.delete')} onClick={() => setConfirmDelete(true)}>
                  <Trash2 />
                </Button>
              )}
              <Button size="lg" className="flex-1" disabled={!canSave} onClick={handleSave}>
                {saving ? t('common.saving') : t('common.save')}
              </Button>
            </div>
          )
        }
      >
        {noAccounts ? (
          <EmptyState
            icon={Wallet}
            title={t('sheet.needAccount')}
            text={t('sheet.needAccountText')}
            action={
              <Button
                onClick={() => {
                  onOpenChange(false)
                  navigate('/mas/cuentas?nueva=1')
                }}
              >
                {t('sheet.createAccount')}
              </Button>
            }
          />
        ) : readOnlyType ? (
          <p className="py-6 text-sm text-muted">{t('sheet.phase2Only')}</p>
        ) : (
          <div className="space-y-5 pb-2">
            <Segmented
              value={type}
              onChange={(v) => {
                setType(v)
                setCategoryId(null)
              }}
              options={[
                { value: 'expense', label: t('sheet.expense'), activeClass: 'text-negative' },
                { value: 'income', label: t('sheet.income'), activeClass: 'text-positive' },
              ]}
            />

            <AmountInput value={amount} onChange={setAmount} currency={currency} tone={type} className="py-2" />

            <div>
              <p className="mb-2 text-[13px] font-medium text-muted">{t('sheet.category')}</p>
              <div className="grid grid-cols-4 gap-2">
                {visibleCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategoryId(c.id)}
                    aria-pressed={mainId === c.id}
                    className={cn(
                      'flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 transition',
                      mainId === c.id ? 'border-primary bg-primary/8' : 'border-transparent bg-surface',
                    )}
                  >
                    <IconBadge icon={c.icon} color={c.color} size="sm" />
                    <span className="w-full truncate text-center text-[11px] font-medium">{categoryName(c)}</span>
                  </button>
                ))}
              </div>
              {mainId && subcategories.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-[13px] font-medium text-muted">{t('sheet.subcategory')}</p>
                  <div className="flex flex-wrap gap-2">
                    {[{ id: mainId, label: t('cat.general') }, ...subcategories.map((c) => ({ id: c.id, label: categoryName(c) }))].map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setCategoryId(o.id)}
                        aria-pressed={categoryId === o.id}
                        className={cn(
                          'h-9 rounded-full px-3.5 text-[13px] font-medium transition',
                          categoryId === o.id ? 'bg-primary text-primary-ink' : 'bg-surface text-ink',
                        )}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {shownFields.length > 0 && <AttributeFields fields={shownFields} values={attributes} onChange={setAttr} />}

            <div className="grid grid-cols-2 gap-3">
              <Field label={t('sheet.account')} htmlFor="tx-account">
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
              <Field label={t('sheet.date')} htmlFor="tx-date">
                <Input id="tx-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
              </Field>
            </div>
            {dateNote && (
              <p className="-mt-2 flex items-start gap-1.5 text-xs text-warning" role="status">
                <TriangleAlert className="mt-px size-3.5 shrink-0" />
                {dateNote}
              </p>
            )}

            <Field label={t('sheet.description')} htmlFor="tx-desc">
              <Input
                id="tx-desc"
                value={description}
                maxLength={120}
                placeholder={type === 'income' ? t('sheet.descIncome') : t('sheet.descExpense')}
                onChange={(e) => setDescription(e.target.value)}
                enterKeyHint="done"
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
            </Field>

            {showNotes ? (
              <Field label={t('sheet.notes')} htmlFor="tx-notes">
                <Textarea id="tx-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
              </Field>
            ) : (
              <button type="button" className="text-sm font-medium text-primary" onClick={() => setShowNotes(true)}>
                {t('sheet.addNote')}
              </button>
            )}
          </div>
        )}
      </Sheet>
      <ConfirmSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t('sheet.deleteTitle')}
        text={t('sheet.deleteText')}
        confirmLabel={t('common.delete')}
        onConfirm={handleDelete}
      />
    </>
  )
}
