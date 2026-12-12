import { useEffect, useState } from 'react'
import type { CurrencyCode } from '@/types/domain'
import { CURRENCIES, minorToInput, parseAmountInput } from '@/utils/money'
import { cn } from '@/utils/cn'
import { t } from '@/i18n'

/** Large amount field that formats as you type ("1.250.000") and reports minor units. */
export function AmountInput({
  value,
  onChange,
  currency,
  autoFocus,
  className,
  tone,
  id,
  allowNegative,
}: {
  value: number | null
  onChange: (minor: number | null) => void
  currency: CurrencyCode
  autoFocus?: boolean
  className?: string
  tone?: 'income' | 'expense'
  id?: string
  allowNegative?: boolean
}) {
  const [text, setText] = useState(value === null ? '' : minorToInput(value, currency))
  const [negative, setNegative] = useState((value ?? 0) < 0)

  // Re-sync when the parent swaps in another record or currency.
  useEffect(() => {
    const parsed = parseAmountInput(text, currency)
    const current = parsed ? parsed.minor * (negative ? -1 : 1) : null
    if (current !== value) {
      setText(value === null ? '' : minorToInput(value, currency))
      setNegative((value ?? 0) < 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, currency])

  const decimals = CURRENCIES[currency].decimals
  return (
    <div className={cn('flex items-baseline justify-center gap-1', className)}>
      {allowNegative && (
        <button
          type="button"
          onClick={() => {
            setNegative(!negative)
            const p = parseAmountInput(text, currency)
            onChange(p ? p.minor * (negative ? 1 : -1) : null)
          }}
          className="num mr-1 rounded-lg bg-surface-2 px-2 text-2xl font-semibold text-muted"
          aria-label={t('amount.sign')}
        >
          {negative ? '−' : '+'}
        </button>
      )}
      <span className="num text-3xl font-semibold text-faint">{currency === 'EUR' ? '€' : '$'}</span>
      <input
        id={id}
        autoFocus={autoFocus}
        inputMode={decimals > 0 ? 'decimal' : 'numeric'}
        enterKeyHint="done"
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        autoComplete="off"
        placeholder="0"
        aria-label={t('amount.aria', { currency })}
        value={text}
        onChange={(e) => {
          if (e.target.value === '') {
            setText('')
            onChange(null)
            return
          }
          const p = parseAmountInput(e.target.value, currency)
          if (!p) return
          setText(p.display)
          onChange(p.minor === 0 ? null : p.minor * (negative ? -1 : 1))
        }}
        className={cn(
          'num max-w-full min-w-0 bg-transparent text-center text-[44px] leading-tight font-semibold tracking-tight outline-none placeholder:text-faint',
          tone === 'income' && 'text-positive',
          tone === 'expense' && 'text-ink',
        )}
        style={{ fontSize: 44, width: `calc(${Math.max(text.length, 1)}ch + 8px)` }}
      />
      <span className="text-sm font-medium text-faint">{currency}</span>
    </div>
  )
}
