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
import { financialPosition, monthlySeries, periodTotals, spendingByCategory } from '@/services/finance'
import { addMonths, parseISODate, toISODate, todayISO } from '@/utils/dates'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { CategoryBreakdown } from './CategoryBreakdown'
import { BackupReminder } from '@/features/settings/BackupReminder'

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
      spending: spendingByCategory(txs, period.range, cur, rates),
      series: monthlySeries(txs, seriesRange, cur, rates),
    }
  }, [accounts, txs, rates, period, cur])

  if (!data) return <PageHeader title="Inicio" />

  if (accounts!.length === 0) {
    return (
      <>
        <PageHeader title="Hola" subtitle="Te damos la bienvenida a Fapp" />
        <EmptyState
          icon={Wallet}
          title="Empieza creando una cuenta"
          text="Tus datos se guardan solo en este dispositivo. Crea tu primera cuenta y registra tus movimientos."
          action={
            <Link to="/mas/cuentas?nueva=1">
              <Button>Crear cuenta</Button>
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
      <PageHeader title="Inicio" />
      <BackupReminder />

      {/* Hero: net worth */}
      <Section className="px-5 pt-1">
        <p className="text-[13px] font-medium text-muted">Patrimonio neto</p>
        <Money value={position.netWorth} currency={cur} tone={position.netWorth < 0 ? 'negative' : 'none'} className="block text-[40px] leading-tight font-bold tracking-tight" />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { label: 'Disponible', value: position.available },
            { label: 'Activos', value: position.assets },
            { label: 'Pasivos', value: position.liabilities, neg: true },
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
            Hay saldos o movimientos en otra moneda sin tasa de cambio; no se incluyen en estos totales.
          </p>
        )}
      </Section>

      <Section>
        <PeriodPicker value={period} onChange={setPeriod} />
        <Panel className="mt-3 p-4">
          <div className="grid grid-cols-2 gap-y-3">
            <div>
              <p className="text-[12px] font-medium text-muted">Ingresos</p>
              <Money value={totals.income} currency={cur} tone="positive" className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">Gastos</p>
              <Money value={totals.expenses} currency={cur} className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">Flujo neto</p>
              <Money value={totals.net} currency={cur} signed tone="auto" className="text-lg font-semibold" />
            </div>
            <div>
              <p className="text-[12px] font-medium text-muted">Tasa de ahorro</p>
              <p className={`num text-lg font-semibold ${savingsPct !== null && savingsPct < 0 ? 'text-negative' : ''}`}>{savingsPct === null ? '—' : `${savingsPct}%`}</p>
            </div>
          </div>
          {savingsPct !== null && (
            <div className="mt-3">
              <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={savingsPct} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso de ahorro">
                <div className="h-full rounded-full bg-positive transition-all" style={{ width: `${Math.min(100, Math.max(0, savingsPct))}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {savingsPct >= 0 ? `Ahorraste el ${savingsPct}% de tus ingresos en este periodo.` : 'Gastaste más de lo que ingresó en este periodo.'}
              </p>
            </div>
          )}
        </Panel>
      </Section>

      <Section title="Gastos por categoría">
        <Panel className="p-4">
          {spending.length ? (
            <CategoryBreakdown items={spending} categories={catMap} currency={cur} limit={6} />
          ) : (
            <p className="py-4 text-center text-sm text-muted">Sin gastos en este periodo.</p>
          )}
        </Panel>
      </Section>

      <Section title="Evolución mensual">
        <Panel className="p-4">
          <Suspense fallback={<div className="h-[224px]" />}>
            <MonthlyChart data={series} currency={cur} />
          </Suspense>
        </Panel>
      </Section>

      <Section
        title="Movimientos recientes"
        action={
          recent.length > 0 && (
            <Link to="/movimientos" className="flex items-center text-sm font-medium text-primary">
              Ver todos <ChevronRight className="size-4" />
            </Link>
          )
        }
      >
        {recent.length ? (
          <Panel className="divide-y divide-border overflow-hidden">
            {recent.map((t) => (
              <TransactionRow key={t.id} tx={t} category={catMap.get(t.categoryId ?? '')} account={accMap.get(t.accountId)} toAccount={accMap.get(t.toAccountId ?? '')} onClick={() => openSheet({ edit: t })} />
            ))}
          </Panel>
        ) : (
          <Panel>
            <EmptyState icon={ChartPie} title="Sin movimientos todavía" text="Toca + para registrar tu primer gasto o ingreso." action={<Button onClick={() => openSheet()}>Registrar movimiento</Button>} />
          </Panel>
        )}
      </Section>
    </>
  )
}
