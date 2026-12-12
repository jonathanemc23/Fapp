import { IconBadge } from '@/components/common/icons'
import { Money } from '@/components/common/Money'
import type { CategoryAmount } from '@/services/finance'
import type { Category, CurrencyCode } from '@/types/domain'
import { t } from '@/i18n'
import { categoryName } from '@/i18n/names'

/** Ranked horizontal bars, each directly labelled with name, amount and share. */
export function CategoryBreakdown({
  items,
  categories,
  currency,
  limit,
}: {
  items: CategoryAmount[]
  categories: Map<string, Category>
  currency: CurrencyCode
  limit?: number
}) {
  const total = items.reduce((s, i) => s + i.amount, 0)
  const max = items[0]?.amount ?? 0
  let shown = items
  if (limit && items.length > limit) {
    const rest = items.slice(limit - 1).reduce((s, i) => s + i.amount, 0)
    shown = [...items.slice(0, limit - 1), { categoryId: '__other', amount: rest }]
  }
  return (
    <ul className="space-y-3.5">
      {shown.map((i) => {
        const c = categories.get(i.categoryId)
        const name = i.categoryId === '__other' ? t('chart.otherCategories') : c ? categoryName(c) : t('chart.uncategorized')
        const color = c?.color ?? '#94a3b8'
        return (
          <li key={i.categoryId} className="flex items-center gap-3">
            <IconBadge icon={c?.icon ?? 'ellipsis'} color={color} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-medium">{name}</span>
                <span className="shrink-0">
                  <Money value={i.amount} currency={currency} className="font-semibold" />
                  <span className="num ml-1.5 text-xs text-faint">{Math.round((i.amount / total) * 100)}%</span>
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full" style={{ width: `${Math.max(2, (i.amount / max) * 100)}%`, backgroundColor: color }} />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
