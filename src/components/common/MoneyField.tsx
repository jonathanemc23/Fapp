import { useEffect, useState } from 'react'
import { Input } from '@/components/ui/input'
import type { CurrencyCode } from '@/types/domain'
import { CURRENCIES, minorToInput, parseAmountInput } from '@/utils/money'

/** Compact amount input for forms (the big AmountInput is for the main amount). Reports minor units. */
export function MoneyField({
  value,
  onChange,
  currency,
  id,
  label,
  className,
}: {
  value: number | null
  onChange: (minor: number | null) => void
  currency: CurrencyCode
  id?: string
  label?: string
  className?: string
}) {
  const [text, setText] = useState(value === null ? '' : minorToInput(value, currency))
  useEffect(() => {
    const p = parseAmountInput(text, currency)
    if ((p?.minor ?? null) !== value) setText(value === null ? '' : minorToInput(value, currency))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, currency])
  return (
    <Input
      id={id}
      aria-label={label}
      inputMode={CURRENCIES[currency].decimals > 0 ? 'decimal' : 'numeric'}
      enterKeyHint="done"
      autoComplete="off"
      placeholder="0"
      value={text}
      className={className}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      onChange={(e) => {
        if (e.target.value === '') {
          setText('')
          return onChange(null)
        }
        const p = parseAmountInput(e.target.value, currency)
        if (!p) return
        setText(p.display)
        onChange(p.minor === 0 ? null : p.minor)
      }}
    />
  )
}
