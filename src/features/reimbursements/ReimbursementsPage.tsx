import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { HandCoins } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Segmented } from '@/components/ui/segmented'
import { EmptyState } from '@/components/common/EmptyState'
import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import { useSettings } from '@/app/SettingsProvider'
import { useCategories, useCategoryMap, useExchangeRates, usePeople, useReceivables, useTransactions } from '@/hooks/useData'
import { receivableInfos, type ReceivableInfo } from '@/services/shared/receivables'
import { convertMinor } from '@/services/finance'
import { formatDate } from '@/utils/dates'
import { categoryName } from '@/i18n/names'
import { t } from '@/i18n'
import { ReceivableSheet } from './ReceivableSheet'

type Tab = 'outstanding' | 'completed' | 'closed'

export function ReimbursementsPage() {
  const { primaryCurrency: cur } = useSettings()
  const txs = useTransactions()
  const receivables = useReceivables()
  const people = usePeople()
  const rates = useExchangeRates()
  const catMap = useCategoryMap(useCategories())
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<Tab>('outstanding')
  const openId = params.get('r')

  const infos = useMemo(() => (txs && receivables ? receivableInfos(receivables, txs) : undefined), [txs, receivables])
  const txMap = useMemo(() => new Map((txs ?? []).map((x) => [x.id, x])), [txs])
  const personName = (id: string) => people?.find((p) => p.id === id)?.name ?? '—'
  const toPrimary = (i: ReceivableInfo, v: number) => convertMinor(v, i.receivable.currency, cur, rates ?? []) ?? 0

  if (!infos) return <PageHeader title={t('reimb.title')} back />

  const inTab = infos.filter((i) =>
    tab === 'outstanding' ? i.outstanding > 0 : tab === 'completed' ? i.state === 'paid' : i.state === 'assumed' || i.state === 'forgiven',
  )
  const owed = infos.reduce((s, i) => s + toPrimary(i, i.outstanding), 0)
  const closedTotal = infos.reduce((s, i) => s + toPrimary(i, i.closedAmount), 0)
  // Group by person, biggest outstanding first.
  const groups = [...new Set(inTab.map((i) => i.receivable.personId))]
    .map((pid) => {
      const items = inTab
        .filter((i) => i.receivable.personId === pid)
        .sort((a, b) => (txMap.get(b.receivable.transactionId)?.date ?? '').localeCompare(txMap.get(a.receivable.transactionId)?.date ?? ''))
      const total = items.reduce((s, i) => s + toPrimary(i, tab === 'outstanding' ? i.outstanding : tab === 'completed' ? i.paid : i.closedAmount), 0)
      return { pid, items, total }
    })
    .sort((a, b) => b.total - a.total)
  const open = openId ? infos.find((i) => i.receivable.id === openId) : undefined

  return (
    <>
      <PageHeader title={t('reimb.title')} back />
      <Section className="px-5 pt-1">
        <p className="text-[13px] font-medium text-muted">{t('reimb.owedToYou')}</p>
        <Money value={owed} currency={cur} className="block text-[34px] leading-tight font-bold tracking-tight" />
        {closedTotal > 0 && <p className="mt-1 text-xs text-muted">{t('reimb.totalAssumed')} <Money value={closedTotal} currency={cur} /></p>}
      </Section>
      <div className="px-5 pt-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'outstanding', label: t('reimb.outstanding') },
            { value: 'completed', label: t('reimb.completed') },
            { value: 'closed', label: t('reimb.closed') },
          ]}
        />
      </div>
      <Section>
        {groups.length === 0 ? (
          <EmptyState icon={HandCoins} title={t('reimb.emptyTitle')} text={t('reimb.emptyText')} />
        ) : (
          <div className="space-y-3">
            {groups.map((g) => (
              <Panel key={g.pid} className="overflow-hidden">
                <div className="flex items-baseline justify-between px-4 pt-3 pb-1">
                  <span className="text-[15px] font-semibold">{personName(g.pid)}</span>
                  <Money value={g.total} currency={cur} className="text-[15px] font-semibold" />
                </div>
                <ul className="divide-y divide-border">
                  {g.items.map((i) => {
                    const tx = txMap.get(i.receivable.transactionId)
                    const cat = catMap.get(tx?.categoryId ?? '')
                    return (
                      <li key={i.receivable.id}>
                        <button
                          type="button"
                          onClick={() => setParams({ r: i.receivable.id })}
                          className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-surface-2"
                        >
                          <IconBadge icon={cat?.icon ?? 'ellipsis'} color={cat?.color ?? '#64748b'} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[14px] font-medium">{tx?.description || (cat ? categoryName(cat) : '—')}</span>
                            <span className="block truncate text-[12px] text-muted">
                              {tx ? formatDate(tx.date) : ''} · {t(`reimb.state.${i.state}`)}
                            </span>
                          </span>
                          <span className="shrink-0 text-right">
                            <Money value={tab === 'outstanding' ? i.outstanding : tab === 'completed' ? i.paid : i.closedAmount} currency={i.receivable.currency} className="block text-[14px] font-semibold" />
                            {i.paid > 0 && tab === 'outstanding' && (
                              <span className="block text-[11px] text-faint">
                                <Money value={i.paid} currency={i.receivable.currency} /> / <Money value={i.receivable.amount} currency={i.receivable.currency} />
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </Panel>
            ))}
          </div>
        )}
        <p className="mt-4 text-center text-xs text-faint">{t('reimb.notIncome')}</p>
      </Section>
      {open && (
        <ReceivableSheet
          key={open.receivable.id}
          info={open}
          personName={personName(open.receivable.personId)}
          expense={txMap.get(open.receivable.transactionId)}
          onClose={() => setParams({})}
        />
      )}
    </>
  )
}
