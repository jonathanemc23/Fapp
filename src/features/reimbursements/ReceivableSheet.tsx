import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/input'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { Money } from '@/components/common/Money'
import { MoneyField } from '@/components/common/MoneyField'
import { useToast } from '@/app/ToastProvider'
import { useAccounts, useCategories, useCategoryMap } from '@/hooks/useData'
import { toUserMessage } from '@/db/errors'
import { closeReceivable, recordReimbursement, reopenReceivable } from '@/services/shared/sharedService'
import { deleteTransaction } from '@/services/transactions/transactionService'
import type { ReceivableInfo } from '@/services/shared/receivables'
import type { ReceivableClosure, Transaction } from '@/types/domain'
import { formatDate, todayISO } from '@/utils/dates'
import { formatMoney } from '@/utils/money'
import { newId } from '@/utils/ids'
import { categoryPath } from '@/i18n/names'
import { t } from '@/i18n'

const LAST_KEY = 'fapp:lastReimbursementAccountId'

/** One amount owed: the original expense, its payments, and the ways to settle it. */
export function ReceivableSheet({ info, personName, expense, onClose }: { info: ReceivableInfo; personName: string; expense?: Transaction; onClose: () => void }) {
  const r = info.receivable
  const accounts = useAccounts()
  const catMap = useCategoryMap(useCategories())
  const toast = useToast()
  const usable = useMemo(() => (accounts ?? []).filter((a) => a.isActive && a.currency === r.currency), [accounts, r.currency])
  const [payId, setPayId] = useState(() => newId())
  const [amount, setAmount] = useState<number | null>(info.outstanding || null)
  const [accountId, setAccountId] = useState<string>('')
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<ReceivableClosure | 'delete' | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  // Default to where money usually lands: the last account used for a reimbursement, else the first non-card account.
  const account =
    usable.find((a) => a.id === accountId) ??
    usable.find((a) => a.id === localStorage.getItem(LAST_KEY)) ??
    usable.find((a) => a.type !== 'credit_card') ??
    usable[0]
  const cat = catMap.get(expense?.categoryId ?? '')
  const accName = (id: string) => accounts?.find((a) => a.id === id)?.name ?? '—'

  async function pay() {
    if (!amount || !account) return
    setBusy(true)
    try {
      await recordReimbursement({ id: payId, receivableId: r.id, amount, accountId: account.id, date })
      localStorage.setItem(LAST_KEY, account.id)
      toast(t('reimb.paymentSaved'))
      setPayId(newId())
      setAmount(Math.max(0, info.outstanding - amount) || null)
    } catch (e) {
      toast(toUserMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function close(as: ReceivableClosure) {
    try {
      await closeReceivable(r.id, as)
      toast(t('reimb.closedDone'))
    } catch (e) {
      toast(toUserMessage(e), 'error')
    }
    setConfirm(null)
  }

  const rest = formatMoney(info.outstanding, r.currency)
  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()} title={personName}>
        <div className="space-y-5 pb-4">
          <div className="rounded-2xl bg-surface p-4 text-sm">
            <p className="text-xs text-muted">{t('reimb.expense')}</p>
            <p className="font-medium">{expense?.description || (cat ? categoryPath(cat, catMap) : '—')}</p>
            {expense && (
              <p className="text-xs text-muted">
                {cat ? `${categoryPath(cat, catMap)} · ` : ''}
                {formatDate(expense.date)} · {accName(expense.accountId)} · <Money value={expense.amount} currency={expense.currency} />
              </p>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-border pt-3">
              <div>
                <p className="text-[11px] text-muted">{t('reimb.share')}</p>
                <Money value={r.amount} currency={r.currency} className="font-semibold" />
              </div>
              <div>
                <p className="text-[11px] text-muted">{t('reimb.history')}</p>
                <Money value={info.paid} currency={r.currency} className="font-semibold text-positive" />
              </div>
              <div>
                <p className="text-[11px] text-muted">{info.closedAmount ? t('reimb.closedAmount') : t('reimb.outstanding')}</p>
                <Money value={info.closedAmount || info.outstanding} currency={r.currency} className="font-semibold" />
              </div>
            </div>
            <p className="mt-2 text-xs font-medium text-muted">{t(`reimb.state.${info.state}`)}</p>
          </div>

          {info.payments.length > 0 && (
            <div>
              <p className="mb-2 text-[13px] font-medium text-muted">{t('reimb.history')}</p>
              <ul className="divide-y divide-border rounded-2xl bg-surface">
                {info.payments.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="flex-1">
                      {formatDate(p.date)} · {accName(p.accountId)}
                    </span>
                    <Money value={p.amount} currency={p.currency} className="font-semibold" />
                    <button
                      type="button"
                      aria-label={t('reimb.deletePayment')}
                      onClick={() => {
                        setDeleting(p.id)
                        setConfirm('delete')
                      }}
                      className="grid size-8 place-items-center rounded-full text-muted"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {info.outstanding > 0 && (
            <div className="space-y-3 rounded-2xl bg-surface p-4">
              <p className="text-[15px] font-semibold">{t('reimb.receive')}</p>
              {usable.length === 0 ? (
                <p className="text-sm text-warning">{t('reimb.noSameCurrency', { currency: r.currency })}</p>
              ) : (
                <>
                  <Field label={t('reimb.payment')} htmlFor="pay-amount">
                    <MoneyField id="pay-amount" value={amount} onChange={setAmount} currency={r.currency} />
                  </Field>
                  <div>
                    <p className="mb-2 text-[13px] font-medium text-muted">{t('reimb.intoAccount')}</p>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('reimb.intoAccount')}>
                      {usable.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          role="radio"
                          aria-checked={account?.id === a.id}
                          onClick={() => setAccountId(a.id)}
                          className={`flex h-10 items-center gap-2 rounded-full border px-3.5 text-[13px] font-medium transition ${account?.id === a.id ? 'border-primary bg-primary/10 text-ink' : 'border-border bg-bg text-muted'}`}
                        >
                          <span className="size-2.5 rounded-full" style={{ backgroundColor: a.color }} />
                          {a.name}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-xs text-faint">{t('reimb.intoHint')}</p>
                  </div>
                  <Field label={t('sheet.date')} htmlFor="pay-date">
                    <Input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                  </Field>
                  {account && date && date < account.openingDate && (
                    <p className="text-xs text-warning" role="status">
                      {t('sheet.beforeOpening', { name: account.name, date: formatDate(account.openingDate) })}
                    </p>
                  )}
                  <Button size="lg" className="w-full" disabled={!amount || amount > info.outstanding || busy || !date} onClick={pay}>
                    {t('reimb.receive')}
                  </Button>
                </>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button variant="secondary" onClick={() => setConfirm('assumed')}>
                  {t('reimb.assume')}
                </Button>
                <Button variant="secondary" onClick={() => setConfirm('forgiven')}>
                  {t('reimb.forgive')}
                </Button>
              </div>
            </div>
          )}

          {(info.state === 'assumed' || info.state === 'forgiven') && (
            <Button
              variant="secondary"
              className="w-full"
              onClick={() =>
                reopenReceivable(r.id)
                  .then(() => toast(t('reimb.reopened')))
                  .catch((e) => toast(toUserMessage(e), 'error'))
              }
            >
              {t('reimb.reopen')}
            </Button>
          )}
          <p className="text-xs text-faint">{t('reimb.notIncome')}</p>
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm === 'delete' ? t('reimb.deletePayment') : confirm === 'assumed' ? t('reimb.assume') : t('reimb.forgive')}
        text={confirm === 'delete' ? t('sheet.deleteText') : t(confirm === 'assumed' ? 'reimb.assumeText' : 'reimb.forgiveText', { amount: rest })}
        confirmLabel={confirm === 'delete' ? t('common.delete') : confirm === 'assumed' ? t('reimb.assume') : t('reimb.forgive')}
        onConfirm={() => {
          if (confirm === 'delete' && deleting) {
            deleteTransaction(deleting)
              .then(() => toast(t('reimb.paymentDeleted')))
              .catch((e) => toast(toUserMessage(e), 'error'))
            setConfirm(null)
          } else if (confirm && confirm !== 'delete') close(confirm)
        }}
      />
    </>
  )
}
