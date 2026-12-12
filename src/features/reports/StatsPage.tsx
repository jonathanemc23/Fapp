import { useMemo, useState } from 'react'
import { PageHeader, Panel, Section } from '@/components/layout/PageHeader'
import { PeriodPicker, initialPeriod, type PeriodState } from '@/components/common/PeriodPicker'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/app/SettingsProvider'
import { useCategories, useCategoryMap, useExchangeRates, useReportTransactions, useTransactions } from '@/hooks/useData'
import { attributeBreakdowns, breakdownForParent, incomeByCategory, monthlySeries, periodTotals, rollUpToParent, spendingByCategory } from '@/services/finance'
import { CategoryBreakdown } from '@/features/dashboard/CategoryBreakdown'
import { MonthlyChart } from '@/features/dashboard/MonthlyChart'
import { Money } from '@/components/common/Money'
import { formatMonthYear } from '@/utils/dates'
import { categoryName } from '@/i18n/names'
import { t } from '@/i18n'
import { FieldBreakdownCard } from './FieldBreakdownCard'

export function StatsPage() {
  const { primaryCurrency: cur } = useSettings()
  // Shared expenses count only your share here.
  const txs = useReportTransactions(useTransactions())
  const rates = useExchangeRates()
  const catMap = useCategoryMap(useCategories())
  const [period, setPeriod] = useState<PeriodState>(() => initialPeriod('last_6'))
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [drill, setDrill] = useState<string | null>(null)
  // Optional subcategory inside the drilled category, to narrow the field charts.
  const [sub, setSub] = useState<string | null>(null)
  const openDrill = (id: string | null) => {
    setDrill(id)
    setSub(null)
  }

  const d = useMemo(() => {
    if (!txs || !rates) return null
    return {
      totals: periodTotals(txs, period.range, cur, rates),
      series: monthlySeries(txs, period.range, cur, rates),
      byLeaf: kind === 'expense' ? spendingByCategory(txs, period.range, cur, rates) : incomeByCategory(txs, period.range, cur, rates),
    }
  }, [txs, rates, period, cur, kind])
  const byCat = d ? rollUpToParent(d.byLeaf, catMap) : []
  const drillItems = d && drill ? breakdownForParent(d.byLeaf, drill, catMap) : []
  const drillCat = drill ? catMap.get(drill) : undefined
  const subCat = sub ? catMap.get(sub) : undefined
  const fieldData = useMemo(() => {
    if (!txs || !rates || !drill) return []
    // The main category's own records count as "general"; selecting it narrows to them.
    const scope = new Set(sub ? [sub] : [drill, ...[...catMap.values()].filter((c) => c.parentId === drill).map((c) => c.id)])
    return attributeBreakdowns(txs, period.range, kind, scope, catMap, cur, rates)
  }, [txs, rates, drill, sub, catMap, period, kind, cur])

  return (
    <>
      <PageHeader title={t('stats.title')} />
      <div className="px-5">
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>
      {d && (
        <>
          <Section title={t('stats.incomeVsExpenses')}>
            <Panel className="p-4">
              <MonthlyChart data={d.series} currency={cur} height={220} />
            </Panel>
          </Section>
          <Section title={t('stats.monthlySummary')}>
            <Panel className="overflow-x-auto">
              <table className="num w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-4 py-2.5 font-medium">{t('stats.month')}</th>
                    <th className="px-2 py-2.5 text-right font-medium">{t('home.income')}</th>
                    <th className="px-2 py-2.5 text-right font-medium">{t('home.expenses')}</th>
                    <th className="px-4 py-2.5 text-right font-medium">{t('chart.net')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[...d.series].reverse().map((m) => (
                    <tr key={m.month}>
                      <td className="px-4 py-2.5">{formatMonthYear(m.month)}</td>
                      <td className="px-2 py-2.5 text-right"><Money value={m.income} currency={cur} compact /></td>
                      <td className="px-2 py-2.5 text-right"><Money value={m.expenses} currency={cur} compact /></td>
                      <td className="px-4 py-2.5 text-right font-semibold"><Money value={m.net} currency={cur} compact tone="auto" /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border font-semibold">
                    <td className="px-4 py-2.5">{t('stats.total')}</td>
                    <td className="px-2 py-2.5 text-right"><Money value={d.totals.income} currency={cur} compact /></td>
                    <td className="px-2 py-2.5 text-right"><Money value={d.totals.expenses} currency={cur} compact /></td>
                    <td className="px-4 py-2.5 text-right"><Money value={d.totals.net} currency={cur} compact tone="auto" /></td>
                  </tr>
                </tfoot>
              </table>
            </Panel>
          </Section>
          <Section title={t('stats.byCategory')}>
            <Segmented
              value={kind}
              onChange={(k) => {
                setKind(k)
                openDrill(null)
              }}
              className="mb-3"
              options={[
                { value: 'expense', label: t('cat.expenses') },
                { value: 'income', label: t('cat.incomes') },
              ]}
            />
            <Panel className="p-4">
              {byCat.length ? (
                <>
                  <CategoryBreakdown items={byCat} categories={catMap} currency={cur} onSelect={(id) => openDrill(drill === id ? null : id)} selectedId={drill} />
                  {!drill && <p className="mt-4 text-center text-xs text-faint">{t('stats.tapForDetail')}</p>}
                </>
              ) : (
                <p className="py-4 text-center text-sm text-muted">{t('stats.noData')}</p>
              )}
            </Panel>
            {drillCat && drillItems.length > 0 && (
              <Panel className="mt-3 p-4">
                <p className="mb-3 text-sm font-semibold">{t('stats.subOf', { name: categoryName(drillCat) })}</p>
                <CategoryBreakdown items={drillItems} categories={catMap} currency={cur} generalId={drill!} onSelect={(id) => setSub(sub === id ? null : id)} selectedId={sub} />
                {drillItems.length > 1 && <p className="mt-4 text-center text-xs text-faint">{t('stats.tapSubForDetail')}</p>}
              </Panel>
            )}
            {drillCat && fieldData.length > 0 && (
              <div className="mt-3 space-y-3">
                <p className="px-1 text-sm font-semibold">
                  {t('stats.byField', { name: subCat ? (sub === drill ? t('cat.direct', { name: categoryName(drillCat) }) : categoryName(subCat)) : categoryName(drillCat) })}
                </p>
                {fieldData.map((f) => (
                  <FieldBreakdownCard key={f.field.id} data={f} currency={cur} color={(subCat ?? drillCat).color} />
                ))}
              </div>
            )}
          </Section>
          <p className="px-5 pt-4 text-center text-xs text-faint">{t('stats.more')}</p>
        </>
      )}
    </>
  )
}
