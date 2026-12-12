import type { CurrencyCode, ExchangeRate } from '@/types/domain'
import { CURRENCIES } from '@/utils/money'

/**
 * Finds the rate to convert `from` → `to` that is nearest on or before `date`
 * (or the latest one when no date is given). Uses an inverse rate when only
 * `to` → `from` exists. Returns null when no rate is defined: callers must then
 * exclude the amount and warn, never assume 1:1.
 */
export function findRate(
  rates: ExchangeRate[],
  from: CurrencyCode,
  to: CurrencyCode,
  date?: string,
): number | null {
  if (from === to) return 1
  let best: { rate: number; date: string } | null = null
  for (const r of rates) {
    let value: number | null = null
    if (r.from === from && r.to === to) value = Number(r.rate)
    else if (r.from === to && r.to === from) value = 1 / Number(r.rate)
    if (value === null || !Number.isFinite(value) || value <= 0) continue
    if (date && r.date > date) continue
    if (!best || r.date > best.date) best = { rate: value, date: r.date }
  }
  return best?.rate ?? null
}

/** Converts minor units between currencies. Rounds once, at the end. */
export function convertMinor(
  minor: number,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRate[],
  date?: string,
): number | null {
  if (from === to) return minor
  const rate = findRate(rates, from, to, date)
  if (rate === null) return null
  const factor = 10 ** (CURRENCIES[to].decimals - CURRENCIES[from].decimals)
  return Math.round(minor * rate * factor)
}
