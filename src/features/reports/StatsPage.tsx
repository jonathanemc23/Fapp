import { useMemo, useState } from 'react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { PeriodPicker, initialPeriod, type PeriodState } from '@/components/common/PeriodPicker'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/SettingsProvider'
import { useCategories, useCategoryMap, useExchangeRates, useTransactions } from '@/hooks/useData'
import { incomeByCategory, monthlySeries, periodTotals, spendingByCategory } from '@/services/finance'
import { CategoryBreakdown } from '@/features/dashboard/CategoryBreakdown'
import { MonthlyChart } from '@/features/dashboard/MonthlyChart'
import { Money } from '@/components/common/Money'
import { formatMonthYear } from '@/utils/dates'

export function StatsPage() {
  const { primaryCurrency: cur } = useSettings()
  const txs = useTransactions()
  const rates = useExchangeRates()
  const catMap = useCategoryMap(useCategories())
  const [period, setPeriod] = useState<PeriodState>(() => initialPeriod('last_6'))
  const [kind, setKind] = useState<'expense' | 'income'>('expense')

  const d = useMemo(() => {
    if (!txs || !rates) return null
    return {
      totals: periodTotals(txs, period.range, cur, rates),
      series: monthlySeries(txs, period.range, cur, rates),
      byCat: kind === 'expense' ? spendingByCategory(txs, period.range, cur, rates) : incomeByCategory(txs, period.range, cur, rates),
    }
  }, [txs, rates, period, cur, kind])

  return (
    <>
      <PageHeader title="Estadísticas" />
      <div className="px-5">
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      {d && (
        <>
          <Section title="Ingresos vs. gastos">
            <Panel className="p-4">
              <MonthlyChart data={d.series} currency={cur} height={220} />
            </Panel>
          </Section>
          <Section title="Resumen mensual">
            <Panel className="overflow-x-auto">
              <table className="num w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-4 py-2.5 font-medium">Mes</th>
                    <th className="px-2 py-2.5 text-right font-medium">Ingresos</th>
                    <th className="px-2 py-2.5 text-right font-medium">Gastos</th>
                    <th className="px-4 py-2.5 text-right font-medium">Neto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...d.series].reverse().map((m) => (
                    <tr key={m.month}>
                      <td className="px-4 py-2.5 first-letter:uppercase">{formatMonthYear(m.month)}</td>
                      <td className="px-2 py-2.5 text-right"><Money value={m.income} currency={cur} compact /></td>
                      <td className="px-2 py-2.5 text-right"><Money value={m.expenses} currency={cur} compact /></td>
                      <td className="px-4 py-2.5 text-right font-semibold"><Money value={m.net} currency={cur} compact tone="auto" /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold">
                    <td className="px-4 py-2.5">Total</td>
                    <td className="px-2 py-2.5 text-right"><Money value={d.totals.income} currency={cur} compact /></td>
                    <td className="px-2 py-2.5 text-right"><Money value={d.totals.expenses} currency={cur} compact /></td>
                    <td className="px-4 py-2.5 text-right"><Money value={d.totals.net} currency={cur} compact tone="auto" /></td>
                  </tr>
                </tfoot>
              </table>
            </Panel>
          </Section>
          <Section title="Por categoría">
            <Segmented
              value={kind}
              onChange={setKind}
              className="mb-3"
              options={[
                { value: 'expense', label: 'Gastos' },
                { value: 'income', label: 'Ingresos' },
              ]}
            />
            <Panel className="p-4">
              {d.byCat.length ? (
                <CategoryBreakdown items={d.byCat} categories={catMap} currency={cur} />
              ) : (
                <p className="py-4 text-center text-sm text-muted">Sin datos en este periodo.</p>
              )}
            </Panel>
          </Section>
          <p className="px-5 pt-4 text-center text-xs text-faint">Más reportes (tasa de ahorro mensual, patrimonio, saldos por cuenta) llegan en la Fase 2.</p>
        </>
      )}
    </>
  )
}
