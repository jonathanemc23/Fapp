import type { CurrencyCode } from '@/types/domain'

/**
 * Money helpers. Amounts are integers in minor units, so arithmetic is exact.
 * COP is handled with 0 decimals (how Colombians actually use it), USD/EUR with 2.
 */
export const CURRENCIES: Record<CurrencyCode, { decimals: number; label: string }> = {
  COP: { decimals: 0, label: 'Peso colombiano' },
  USD: { decimals: 2, label: 'Dólar estadounidense' },
  EUR: { decimals: 2, label: 'Euro' },
}

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[]

/** Largest amount accepted from input (keeps every sum far below Number.MAX_SAFE_INTEGER). */
export const MAX_MINOR = 999_999_999_999

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(currency: CurrencyCode, compact: boolean): Intl.NumberFormat {
  const key = `${currency}-${compact}`
  let f = formatters.get(key)
  if (!f) {
    const d = CURRENCIES[currency].decimals
    f = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      ...(compact
        ? { notation: 'compact', maximumFractionDigits: 1 }
        : { minimumFractionDigits: d, maximumFractionDigits: d }),
    })
    formatters.set(key, f)
  }
  return f
}

export function toMajor(minor: number, currency: CurrencyCode): number {
  return minor / 10 ** CURRENCIES[currency].decimals
}

/** Formats minor units, e.g. formatMoney(1250000, 'COP') → "$ 1.250.000". */
export function formatMoney(
  minor: number,
  currency: CurrencyCode,
  opts: { compact?: boolean; signed?: boolean } = {},
): string {
  const text = formatter(currency, !!opts.compact).format(toMajor(Math.abs(minor), currency))
  if (minor < 0) return `−${text}`
  if (opts.signed && minor > 0) return `+${text}`
  return text
}

/**
 * Parses what the user typed into an amount field.
 * Colombian convention: "." groups thousands and "," marks decimals, but a "." typed
 * from an English keyboard is also accepted as decimal mark when it can't be a
 * thousands separator (fewer than 3 digits after it).
 * Returns { minor, display } or null if nothing valid was typed.
 */
export function parseAmountInput(
  raw: string,
  currency: CurrencyCode,
): { minor: number; display: string } | null {
  const decimals = CURRENCIES[currency].decimals
  const cleaned = raw.replace(/[^\d.,]/g, '')
  if (!cleaned) return null

  let intDigits = cleaned
  let fracDigits: string | null = null
  if (decimals > 0) {
    const lastSep = Math.max(cleaned.lastIndexOf(','), cleaned.lastIndexOf('.'))
    if (lastSep >= 0) {
      const after = cleaned.slice(lastSep + 1).replace(/\D/g, '')
      if (after.length <= decimals) {
        intDigits = cleaned.slice(0, lastSep)
        fracDigits = after
      }
    }
  }
  intDigits = intDigits.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!intDigits) intDigits = '0'
  if (intDigits.length > 13) return null

  const frac = (fracDigits ?? '').padEnd(decimals, '0').slice(0, decimals)
  const minor = Number(intDigits + frac)
  if (!Number.isSafeInteger(minor) || minor > MAX_MINOR) return null

  const grouped = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const display = fracDigits !== null ? `${grouped},${fracDigits}` : grouped
  return { minor, display }
}

/** Converts minor units into the editable display used by parseAmountInput. */
export function minorToInput(minor: number, currency: CurrencyCode): string {
  const d = CURRENCIES[currency].decimals
  const abs = Math.abs(minor)
  const int = Math.floor(abs / 10 ** d).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  if (d === 0) return int
  const frac = (abs % 10 ** d).toString().padStart(d, '0')
  return frac === '00' ? int : `${int},${frac}`
}
