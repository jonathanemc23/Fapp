import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Sheet } from '@/components/ui/drawer'
import { Button } from '@/components/ui/button'
import { Field, Input, Select } from '@/components/ui/input'
import { ConfirmSheet } from '@/components/common/ConfirmSheet'
import { MoneyField } from '@/components/common/MoneyField'
import { useToast } from '@/app/ToastProvider'
import { useAccounts } from '@/hooks/useData'
import { toUserMessage } from '@/db/errors'
import { deleteRule, runDueRules, saveRule, setRuleActive } from '@/services/recurring/recurringService'
import { nextDue } from '@/services/recurring/schedule'
import type { Frequency, RecurringRule } from '@/types/domain'
import { formatDate } from '@/utils/dates'
import { t } from '@/i18n'

/** Edit a schedule. Changes apply from the next due date; recorded movements are left as they are. */
export function RecurringSheet({ rule, onClose }: { rule: RecurringRule; onClose: () => void }) {
  const accounts = useAccounts()
  const toast = useToast()
  const [amount, setAmount] = useState<number | null>(rule.template.amount)
  const [accountId, setAccountId] = useState(rule.template.accountId)
  const [description, setDescription] = useState(rule.template.description)
  const [frequency, setFrequency] = useState<Frequency>(rule.frequency)
  const [endDate, setEndDate] = useState(rule.endDate ?? '')
  const [confirm, setConfirm] = useState(false)
  const usable = useMemo(() => (accounts ?? []).filter((a) => a.isActive || a.id === rule.template.accountId), [accounts, rule.template.accountId])
  const currency = usable.find((a) => a.id === accountId)?.currency ?? 'COP'
  const next = nextDue({ ...rule, frequency, endDate: endDate || null }, rule.lastRunDate)

  async function save() {
    if (!amount) return
    try {
      await saveRule({ ...rule, template: { ...rule.template, amount, accountId, description }, frequency, endDate: endDate || null })
      await runDueRules()
      toast(t('rec.updated'))
      onClose()
    } catch (e) {
      toast(toUserMessage(e), 'error')
    }
  }

  return (
    <>
      <Sheet
        open
        onOpenChange={(o) => !o && onClose()}
        title={t('rec.edit')}
        footer={
          <div className="flex gap-2">
            <Button variant="danger" size="lg" className="w-14 px-0" aria-label={t('rec.delete')} onClick={() => setConfirm(true)}>
              <Trash2 />
            </Button>
            <Button size="lg" className="flex-1" disabled={!amount} onClick={save}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 pb-2">
          <Field label={t('sheet.description')} htmlFor="rec-desc">
            <Input id="rec-desc" value={description} maxLength={120} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('common.amount')} htmlFor="rec-amount">
              <MoneyField id="rec-amount" value={amount} onChange={setAmount} currency={currency} />
            </Field>
            <Field label={t('sheet.account')} htmlFor="rec-account">
              <Select id="rec-account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {usable
                  .filter((a) => a.currency === currency || a.id === accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('rec.repeat')} htmlFor="rec-freq">
              <Select id="rec-freq" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
                <option value="monthly">{t('rec.monthly')}</option>
                <option value="weekly">{t('rec.weekly')}</option>
                <option value="yearly">{t('rec.yearly')}</option>
              </Select>
            </Field>
            <Field label={t('rec.endDate')} htmlFor="rec-end">
              <Input id="rec-end" type="date" value={endDate} min={rule.startDate} onChange={(e) => setEndDate(e.target.value)} />
            </Field>
          </div>
          <p className="text-sm text-muted">{next ? t('rec.next', { date: formatDate(next) }) : t('rec.ended')}</p>
          <p className="text-xs text-faint">{t('rec.editNote')}</p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() =>
              setRuleActive(rule.id, !rule.isActive)
                .then(() => (rule.isActive ? undefined : runDueRules()))
                .then(onClose)
                .catch((e) => toast(toUserMessage(e), 'error'))
            }
          >
            {rule.isActive ? t('rec.pause') : t('rec.resume')}
          </Button>
        </div>
      </Sheet>
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title={t('rec.delete')}
        text={t('rec.deleteText')}
        confirmLabel={t('common.delete')}
        onConfirm={() =>
          deleteRule(rule.id)
            .then(() => {
              toast(t('rec.deleted'))
              setConfirm(false)
              onClose()
            })
            .catch((e) => toast(toUserMessage(e), 'error'))
        }
      />
    </>
  )
}
