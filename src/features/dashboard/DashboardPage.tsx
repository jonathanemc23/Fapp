import { lazy, Suspense, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartPie, ChevronRight, TriangleAlert, Wallet } from 'lucide-react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/EmptyState'
import { Money } from '@/components/common/Money'
import { PeriodPicker, initialPeriod, type PeriodState } from '@/components/common/PeriodPicker'
import { useSettings } from '@/app/SettingsProvider'
import { useOpenTransactionSheet } from '@/app/TransactionSheetProvider'
import { useAccountMap, useAccounts, useCategories, useCategoryMap, useExchangeRates, useTransactions } from '@/hooks/useData'
import { financialPosition, monthlySeries, periodTotals, rollUpToParent, spendingByCategory } from '@/services/finance'
import { addMonths, parseISODate, toISODate, todayISO } from '@/utils/dates'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { CategoryBreakdown } from './CategoryBreakdown'
import { BackupReminder } from '@/features/settings/BackupReminder'
import { t } from '@/i18n'

// Recharts is loaded in its own chunk so the first screen paints sooner.
const MonthlyChart = lazy(() => import('./MonthlyChart').then((m) => ({ default: m.MonthlyChart })))

export function DashboardPage() {
  const { primaryCurrency: cur } = useSettings()
  const accounts = useAccounts()
  const txs = useTransactions()
  const categories = useCategories()
  const rates = useExchangeRates()
  const catMap = useCategoryMap(categories)
  const accMap = useAccountMap(accounts)
  const openSheet = useOpenTransactionSheet()
  const [period, setPeriod] = useState<PeriodState>(() => initialPeriod())

  const data = useMemo(() => {
    if (!accounts || !txs || !rates) return null
    const today = todayISO()
    // Position is shown as of today, or as of the end of a past period.
    const asOf = period.range.end < today ? period.range.end : today
    const endMonth = parseISODate(period.range.end)
    const seriesRange = { start: toISODate(addMonths(endMonth, -5)), end: period.range.end }
    return {
      asOf,
      position: financialPosition(accounts, txs, cur, rates, asOf),
      totals: periodTotals(txs, period.range, cur, rates),
      spending: rollUpToParent(spendingByCategory(txs, period.range, cur, rates), catMap),
      series: monthlySeries(txs, seriesRange, cur, rates),
    }
  }, [accounts, txs, rates, period, cur, catMap])

  if (!data) return <PageHeader title={t('home.title')} />

  if (accounts!.length === 0) {
    return (
      <>
        <PageHeader title={t('home.hello')} subtitle={t('home.welcome')} />
        <EmptyState
          icon={Wallet}
          title={t('home.startTitle')}
          text={t('home.startText')}
          action={
            <Link to="/mas/cuentas?nueva=1">
              <Button>{t('sheet.createAccount')}</Button>
            </Link>
          }
        />
      </>
    )
  }

  const { position, totals, spending, series } = data
  const recent = txs!.slice(0, 5)
  const unconverted = position.unconverted + totals.unconverted
  const savingsPct = totals.savingsRate === null ? null : Math.round(totals.savingsRate * 100)

  return (
    <>
      <PageHeader title={t('home.title')} />
      <BackupReminder />

      {/* Hero: net worth */}
      <Section className="px-5 pt-1">
        <p className="text-[13px] font-medium text-muted">{t('home.netWorth')}</p>
        <Money value={position.netWorth} currency={cur} tone={position.netWorth < 0 ? 'negative' : 'none'} className="block text-[40px] leading-tight font-bold tracking-tight" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: t('home.available'), value: position.available },
            { label: t('home.assets'), value: position.assets },
            { label: t('home.liabilities'), value: position.liabilities, neg: true },
          ].map((k) => (
            <div key={k.label} className="rounded-2xl bg-surface px-3 py-2.5">
              <p className="text-[11px] font-medium text-muted">{k.label}</p>
              <Money value={k.value} currency={cur} compact={Math.abs(k.value) >= 10_000_000} className={`block truncate text-[13.5px] font-semibold ${k.neg && k.value > 0 ? 'text-negative' : ''}`} />
            </div>
          ))}
        </div>
        {unconverted > 0 && (
          <p className="mt-3 flex items-start gap-1.5 text-xs text-warning">
            <TriangleAlert className="mt-px size-3.5 shrink-0" />
            {t('home.unconverted')}
          </p>
        )}
      </Section>

      <Section>
        <PeriodPicker value={period} onChange={setPeriod} />
        <Panel className="mt-3 p-4">
          <div className="grid grid-cols-2 gap-y-3">
            <div>
              <p className="text-[12px] font-medium text-muted">{t('home.income')}</p>
              <Money value={totals.income} currency={cur} tone="positive" className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">{t('home.expenses')}</p>
              <Money value={totals.expenses} currency={cur} className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">{t('home.netFlow')}</p>
              <Money value={totals.net} currency={cur} signed tone="auto" className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">{t('home.savingsRate')}</p>
              <p className={`num text-lg font-semibold ${savingsPct !== null && savingsPct < 0 ? 'text-negative' : ''}`}>{savingsPct === null ? '—' : `${savingsPct}%`}</p>
            </div>
          </div>
          {savingsPct !== null && (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={savingsPct} aria-valuemin={0} aria-valuemax={100} aria-label={t('home.savingsProgress')}>
                <div className="h-full rounded-full bg-positive transition-all" style={{ width: `${Math.min(100, Math.max(0, savingsPct))}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {savingsPct >= 0 ? t('home.savedPct', { pct: savingsPct }) : t('home.overspent')}
              </p>
            </div>
          )}
        </Panel>
      </Section>

      <Section title={t('home.byCategory')}>
        <Panel className="p-4">
          {spending.length ? (
            <CategoryBreakdown items={spending} categories={catMap} currency={cur} limit={6} />
          ) : (
            <p className="py-4 text-center text-sm text-muted">{t('home.noExpenses')}</p>
          )}
        </Panel>
      </Section>

      <Section title={t('home.monthly')}>
        <Panel className="p-4">
          <Suspense fallback={<div className="h-[224px]" />}>
            <MonthlyChart data={series} currency={cur} />
          </Suspense>
        </Panel>
      </Section>

      <Section
        title={t('home.recent')}
        action={
          recent.length > 0 && (
            <Link to="/movimientos" className="flex items-center text-sm font-medium text-primary">
              {t('home.seeAll')} <ChevronRight className="size-4" />
            </Link>
          )
        }
      >
        {recent.length ? (
          <Panel className="divide-y divide-border overflow-hidden">
            {recent.map((t) => (
              <TransactionRow key={t.id} tx={t} category={catMap.get(t.categoryId ?? '')}
                      parent={catMap.get(catMap.get(t.categoryId ?? '')?.parentId ?? '')} account={accMap.get(t.accountId)} toAccount={accMap.get(t.toAccountId ?? '')} onClick={() => openSheet({ edit: t })} />
            ))}
          </Panel>
        ) : (
          <Panel>
            <EmptyState icon={ChartPie} title={t('home.noTxTitle')} text={t('home.noTxText')} action={<Button onClick={() => openSheet()}>{t('home.recordTx')}</Button>} />
          </Panel>
        )}
      </Section>
    </>
  )
}
