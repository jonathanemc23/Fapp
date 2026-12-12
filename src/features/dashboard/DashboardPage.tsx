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
import { useAccountMap, useAccounts, useCategories, useCategoryMap, useExchangeRates, useReceivables, useReportTransactions, useTransactions } from '@/hooks/useData'
import { useSharingLabels } from '@/features/transactions/useSharing'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/database'
import { dueDates } from '@/services/recurring/schedule'
import { ruleTitle } from '@/features/recurring/RecurringPage'
import { categoryName } from '@/i18n/names'
import { Repeat } from 'lucide-react'
import { receivableInfos } from '@/services/shared/receivables'
import { convertMinor } from '@/services/finance'
import { accountBalance, financialPosition, monthlySeries, periodTotals, rollUpToParent, spendingByCategory } from '@/services/finance'
import { addMonths, formatDate, parseISODate, toISODate, todayISO } from '@/utils/dates'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { CategoryBreakdown } from './CategoryBreakdown'
import { BackupReminder } from '@/features/settings/BackupReminder'
import { t } from '@/i18n'
import { cn } from '@/utils/cn'

const ACCOUNT_KEY = 'fapp.home.account'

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
  const sharing = useSharingLabels()
  const receivables = useReceivables()
  // Reports count only your share of shared expenses; balances use the real movements.
  const reportTxs = useReportTransactions(txs)
  const rules = useLiveQuery(() => db.recurring.toArray(), [])
  const [period, setPeriod] = useState<PeriodState>(() => initialPeriod())
  // '' means all accounts. Remembered on this device only.
  const [accountId, setAccountIdState] = useState<string>(() => localStorage.getItem(ACCOUNT_KEY) ?? '')
  const setAccountId = (id: string) => {
    setAccountIdState(id)
    if (id) localStorage.setItem(ACCOUNT_KEY, id)
    else localStorage.removeItem(ACCOUNT_KEY)
  }
  const account = accountId ? accMap.get(accountId) : undefined
  // A remembered account that was deleted falls back to all accounts.
  const selectedId = account ? accountId : ''

  const data = useMemo(() => {
    if (!accounts || !txs || !rates || !reportTxs || !receivables) return null
    const acc = accountId ? accounts.find((a) => a.id === accountId) : undefined
    // Income and expenses of the chosen account; transfers never count as either.
    const scoped = acc ? txs.filter((x) => x.accountId === acc.id || x.toAccountId === acc.id) : txs
    const scopedReport = acc ? reportTxs.filter((x) => x.accountId === acc.id || x.toAccountId === acc.id) : reportTxs
    // Money others still owe you is an asset (all accounts view only).
    const owedToYou = acc ? 0 : receivableInfos(receivables, txs).reduce((s, i) => s + (convertMinor(i.outstanding, i.receivable.currency, cur, rates) ?? 0), 0)
    const today = todayISO()
    // Position is shown as of today, or as of the end of a past period.
    const asOf = period.range.end < today ? period.range.end : today
    const endMonth = parseISODate(period.range.end)
    const seriesRange = { start: toISODate(addMonths(endMonth, -5)), end: period.range.end }
    return {
      asOf,
      position: financialPosition(acc ? [acc] : accounts, txs, cur, rates, asOf),
      balance: acc ? accountBalance(acc, txs, asOf) : 0,
      scoped,
      owedToYou,
      // Money paid back to you in the period: shown on its own, never as income.
      reimbursed: scoped.reduce((s, x) => (x.type === 'reimbursement' && x.date >= period.range.start && x.date <= period.range.end ? s + (convertMinor(x.amount, x.currency, cur, rates, x.date) ?? 0) : s), 0),
      totals: periodTotals(scopedReport, period.range, cur, rates),
      spending: rollUpToParent(spendingByCategory(scopedReport, period.range, cur, rates), catMap),
      series: monthlySeries(scopedReport, seriesRange, cur, rates),
    }
  }, [accounts, txs, rates, period, cur, catMap, accountId, reportTxs, receivables])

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

  const { position, totals, spending, series, balance, scoped, owedToYou, reimbursed } = data
  const netWorth = position.netWorth + owedToYou
  const recent = scoped.slice(0, 5)
  // Scheduled movements in the next 31 days, so a monthly one always shows (the account filter applies).
  const today = todayISO()
  const horizon = toISODate(new Date(parseISODate(today).getTime() + 31 * 86_400_000))
  const upcoming = (rules ?? [])
    .filter((r) => r.isActive && !r.lastError && (!accountId || r.template.accountId === accountId || r.template.toAccountId === accountId))
    .flatMap((r) => dueDates(r, r.lastRunDate && r.lastRunDate > today ? r.lastRunDate : today, horizon, 5).map((date) => ({ r, date })))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4)
  const unconverted = position.unconverted + totals.unconverted
  const savingsPct = totals.savingsRate === null ? null : Math.round(totals.savingsRate * 100)

  return (
    <>
      <PageHeader title={t('home.title')} />
      <BackupReminder />

      {/* Account filter */}
      <div className="mb-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" role="radiogroup" aria-label={t('home.accountFilter')}>
        {[{ id: '', name: t('home.allAccounts') }, ...accounts!.filter((a) => a.isActive || a.id === selectedId)].map((a) => (
          <button
            key={a.id}
            type="button"
            role="radio"
            aria-checked={selectedId === a.id}
            onClick={() => setAccountId(a.id)}
            className={cn(
              'h-8 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition',
              selectedId === a.id ? 'bg-primary text-primary-ink' : 'bg-surface text-muted',
            )}
          >
            {a.name}
          </button>
        ))}
      </div>

      {/* Hero: net worth, or the chosen account's balance */}
      <Section className="px-5 pt-1">
        {account ? (
          <>
            <p className="text-[13px] font-medium text-muted">{t('home.balanceOf', { name: account.name })}</p>
            <Money value={balance} currency={account.currency} tone={balance < 0 ? 'negative' : 'none'} className="block text-[40px] leading-tight font-bold tracking-tight" />
            {account.type === 'credit_card' && <p className="mt-1 text-xs text-muted">{t('home.cardHint')}</p>}
          </>
        ) : (
          <>
            <p className="text-[13px] font-medium text-muted">{t('home.netWorth')}</p>
            <Money value={netWorth} currency={cur} tone={netWorth < 0 ? 'negative' : 'none'} className="block text-[40px] leading-tight font-bold tracking-tight" />
            <div className={`mt-3 grid gap-2 ${owedToYou > 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {[
                { label: t('home.youHave'), value: position.assets },
                ...(owedToYou > 0 ? [{ label: t('reimb.owedToYou'), value: owedToYou, to: '/mas/reembolsos' }] : []),
                { label: t('home.youOwe'), value: position.liabilities, neg: true },
              ].map((k: { label: string; value: number; neg?: boolean; to?: string }) => k.to ? (
                <Link key={k.label} to={k.to} className="rounded-2xl bg-surface px-3 py-2.5 active:opacity-80">
                  <p className="text-[11px] font-medium text-muted">{k.label}</p>
                  <Money value={k.value} currency={cur} compact={Math.abs(k.value) >= 10_000_000} className="block truncate text-[15px] font-semibold text-positive" />
                </Link>
              ) : (
                <div key={k.label} className="rounded-2xl bg-surface px-3 py-2.5">
                  <p className="text-[11px] font-medium text-muted">{k.label}</p>
                  <Money value={k.value} currency={cur} compact={Math.abs(k.value) >= (owedToYou > 0 ? 10_000_000 : 100_000_000)} className={`block truncate text-[15px] font-semibold ${k.neg && k.value > 0 ? 'text-negative' : ''}`} />
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-faint">{t('home.netWorthHint')}</p>
          </>
        )}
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
          {reimbursed > 0 && (
            <Link to="/mas/reembolsos" className="mt-3 flex items-start justify-between gap-3 rounded-xl bg-positive/8 px-3 py-2.5 active:opacity-80">
              <span>
                <span className="block text-[12px] font-medium text-muted">{t('home.reimbursed')}</span>
                <span className="block text-[11px] text-faint">{t('home.reimbursedHint')}</span>
              </span>
              <Money value={reimbursed} currency={cur} signed tone="positive" className="shrink-0 text-lg font-semibold" />
            </Link>
          )}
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

      {upcoming.length > 0 && (
        <Section
          title={t('rec.upcoming')}
          action={
            <Link to="/mas/recurrentes" className="flex items-center text-sm font-medium text-primary">
              {t('home.seeAll')} <ChevronRight className="size-4" />
            </Link>
          }
        >
          <Panel className="divide-y divide-border overflow-hidden">
            {upcoming.map(({ r, date }) => {
              const cat = catMap.get(r.template.categoryId ?? '')
              return (
                <div key={`${r.id}-${date}`} className="flex items-center gap-3 px-4 py-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                    <Repeat className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium">{ruleTitle(r, cat ? categoryName(cat) : undefined, accMap.get(r.template.toAccountId ?? '')?.name)}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {formatDate(date)} · {accMap.get(r.template.accountId)?.name}
                    </span>
                  </span>
                  <Money value={r.template.type === 'income' ? r.template.amount : -r.template.amount} currency={accMap.get(r.template.accountId)?.currency ?? cur} signed={r.template.type === 'income'} tone={r.template.type === 'income' ? 'positive' : 'none'} className="shrink-0 text-[15px] font-semibold" />
                </div>
              )
            })}
          </Panel>
        </Section>
      )}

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
              <TransactionRow key={t.id} tx={t} label={sharing.title(t)} shared={sharing.shared(t)} category={catMap.get(t.categoryId ?? '')}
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
