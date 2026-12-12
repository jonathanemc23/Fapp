import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthPoint } from '@/services/finance'
import type { CurrencyCode } from '@/types/domain'
import { formatMonthShort, formatMonthYear } from '@/utils/dates'
import { formatMoney } from '@/utils/money'
import { t } from '@/i18n'

/** Income vs expenses per month: two series, one axis, legend + tooltip. */
export function MonthlyChart({ data, currency, height = 200 }: { data: MonthPoint[]; currency: CurrencyCode; height?: number }) {
  return (
    <div>
      <div className="mb-2 flex gap-4 text-xs text-muted" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: 'var(--chart-income)' }} /> {t('chart.income')}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: 'var(--chart-expense)' }} /> {t('chart.expenses')}
        </span>
      </div>
      <div style={{ height }} role="img" aria-label={t('chart.aria')}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }} barGap={2} barCategoryGap="24%">
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
            <XAxis dataKey="month" tickFormatter={formatMonthShort} tickLine={false} axisLine={false} tick={{ fill: 'var(--faint)', fontSize: 11 }} interval="preserveStartEnd" />
            <YAxis
              tickFormatter={(v: number) => formatMoney(v, currency, { compact: true })}
              tickLine={false}
              axisLine={false}
              width={58}
              tick={{ fill: 'var(--faint)', fontSize: 11 }}
            />
            <Tooltip
              cursor={{ fill: 'var(--surface-2)' }}
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="rounded-xl border border-border bg-surface px-3 py-2 text-xs shadow-lg">
                    <p className="mb-1 font-semibold">{formatMonthYear(String(label))}</p>
                    {(() => {
                      const p = payload[0].payload as MonthPoint
                      return (
                        <div className="num space-y-0.5 text-ink">
                          <p>{t('chart.income')}: {formatMoney(p.income, currency)}</p>
                          <p>{t('chart.expenses')}: {formatMoney(p.expenses, currency)}</p>
                          <p className="font-semibold">{t('chart.net')}: {formatMoney(p.net, currency, { signed: true })}</p>
                        </div>
                      )
                    })()}
                  </div>
                ) : null
              }
            />
            <Bar dataKey="income" name={t('chart.income')} fill="var(--chart-income)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
            <Bar dataKey="expenses" name={t('chart.expenses')} fill="var(--chart-expense)" radius={[4, 4, 0, 0]} maxBarSize={22} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
