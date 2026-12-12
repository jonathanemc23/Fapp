import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, Repeat, TriangleAlert } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import { db } from '@/db/database'
import { useAccounts, useCategories, useCategoryMap } from '@/hooks/useData'
import { nextDue } from '@/services/recurring/schedule'
import type { RecurringRule } from '@/types/domain'
import { formatDate } from '@/utils/dates'
import { categoryName } from '@/i18n/names'
import { t, type MessageKey } from '@/i18n'
import { RecurringSheet } from './RecurringSheet'

export function ruleTitle(r: RecurringRule, catName?: string, toName?: string): string {
  if (r.template.description) return r.template.description
  if (r.template.type === 'transfer') return t('tx.transferTo', { name: toName ?? '—' })
  return catName ?? '—'
}

export function RecurringPage() {
  const rules = useLiveQuery(() => db.recurring.toArray(), [])
  const accounts = useAccounts()
  const catMap = useCategoryMap(useCategories())
  const [open, setOpen] = useState<RecurringRule | null>(null)
  const accName = (id: string | null) => accounts?.find((a) => a.id === id)?.name

  const sorted = [...(rules ?? [])].map((r) => ({ r, next: nextDue(r, r.lastRunDate) })).sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'))

  return (
    <>
      <PageHeader title={t('rec.title')} back />
      <Section className="px-5 pt-2">
        {rules && rules.length === 0 ? (
          <EmptyState icon={Repeat} title={t('rec.emptyTitle')} text={t('rec.emptyText')} />
        ) : (
          <Panel className="divide-y divide-border overflow-hidden">
            {sorted.map(({ r, next }) => {
              const cat = catMap.get(r.template.categoryId ?? '')
              const status = r.lastError ? null : !r.isActive ? t('rec.paused') : next ? t('rec.next', { date: formatDate(next) }) : t('rec.ended')
              return (
                <button key={r.id} type="button" onClick={() => setOpen(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-2">
                  {r.template.type === 'transfer' ? (
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                      <ArrowLeftRight className="size-5" />
                    </span>
                  ) : (
                    <IconBadge icon={cat?.icon ?? 'ellipsis'} color={cat?.color ?? '#64748b'} />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-[15px] font-medium ${r.isActive ? '' : 'text-muted'}`}>{ruleTitle(r, cat ? categoryName(cat) : undefined, accName(r.template.toAccountId))}</span>
                    <span className="block truncate text-[12px] text-muted">
                      {t(`rec.${r.frequency}`)} · {accName(r.template.accountId)}
                    </span>
                    {r.lastError ? (
                      <span className="flex items-center gap-1 text-[12px] text-warning">
                        <TriangleAlert className="size-3.5" /> {t('rec.error', { msg: t(r.lastError as MessageKey) })}
                      </span>
                    ) : (
                      <span className="block text-[12px] text-faint">{status}</span>
                    )}
                  </span>
                  <Money value={r.template.type === 'income' ? r.template.amount : -r.template.amount} currency={accounts?.find((a) => a.id === r.template.accountId)?.currency ?? 'COP'} signed={r.template.type === 'income'} tone={r.template.type === 'income' ? 'positive' : 'none'} className="shrink-0 text-[15px] font-semibold" />
                </button>
              )
            })}
          </Panel>
        )}
      </Section>
      {open && <RecurringSheet key={open.id} rule={open} onClose={() => setOpen(null)} />}
    </>
  )
}
