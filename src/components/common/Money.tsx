import type { CurrencyCode } from '@/types/domain'
import { formatMoney } from '@/utils/money'
import { cn } from '@/utils/cn'

/** Renders an amount with tabular numerals. `tone="auto"` colours positive green and negative red. */
export function Money({
  value,
  currency,
  signed,
  compact,
  tone = 'none',
  className,
}: {
  value: number
  currency: CurrencyCode
  signed?: boolean
  compact?: boolean
  tone?: 'none' | 'auto' | 'positive' | 'negative'
  className?: string
}) {
  const color =
    tone === 'positive' || (tone === 'auto' && value > 0)
      ? 'text-positive'
      : tone === 'negative' || (tone === 'auto' && value < 0)
        ? 'text-negative'
        : ''
  return <span className={cn('num', color, className)}>{formatMoney(value, currency, { signed, compact })}</span>
}
