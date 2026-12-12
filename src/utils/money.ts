import type { CurrencyCode } from '@/types/domain'
import { getLang, localeOf, type Lang } from '@/i18n'

/**
 * Money helpers. Amounts are integers in minor units, so arithmetic is exact.
 * COP is handled with 0 decimals (how Colombians actually use it), USD/EUR with 2.
 */
export const CURRENCIES: Record<CurrencyCode, { decimals: number }> = {
  COP: { decimals: 0 },
  USD: { decimals: 2 },
  EUR: { decimals: 2 },
}

/** Grouping and decimal marks per language: en 1,250,000.50 · es 1.250.000,50 */
export function separators(lang: Lang = getLang()) {
  return lang === 'es' ? { group: '.', decimal: ',' } : { group: ',', decimal: '.' }
}

export const CURRENCY_CODES = Object.keys(CURRENCIES) as CurrencyCode[]

/** Largest amount accepted from input (keeps every sum far below Number.MAX_SAFE_INTEGER). */
export const MAX_MINOR = 999_999_999_999

const formatters = new Map<string, Intl.NumberFormat>()
function formatter(currency: CurrencyCode, compact: boolean, lang: Lang): Intl.NumberFormat {
  const key = `${lang}-${currency}-${compact}`
  let f = formatters.get(key)
  if (!f) {
    const d = CURRENCIES[currency].decimals
    f = new Intl.NumberFormat(localeOf(lang), {
      style: 'currency',
      currency,
      // "$" rather than "COP"; each account already shows its currency code.
      currencyDisplay: 'narrowSymbol',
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

/** Formats minor units, e.g. formatMoney(1250000, 'COP') → "COP 1,250,000" (en) or "$ 1.250.000" (es). */
export function formatMoney(
  minor: number,
  currency: CurrencyCode,
  opts: { compact?: boolean; signed?: boolean; lang?: Lang } = {},
): string {
  const text = formatter(currency, !!opts.compact, opts.lang ?? getLang()).format(toMajor(Math.abs(minor), currency))
  if (minor < 0) return `−${text}`
  if (opts.signed && minor > 0) return `+${text}`
  return text
}

/**
 * Parses what the user typed into an amount field.
 * Either "." or "," is accepted as decimal mark when it can't be a thousands
 * separator (at most 2 digits after it), so both 1.250,50 and 1,250.50 work
 * whatever the keyboard. The display uses the current language's marks.
 * Returns { minor, display } or null if nothing valid was typed.
 */
export function parseAmountInput(
  raw: string,
  currency: CurrencyCode,
  lang: Lang = getLang(),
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

  const sep = separators(lang)
  const grouped = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, sep.group)
  const display = fracDigits !== null ? `${grouped}${sep.decimal}${fracDigits}` : grouped
  return { minor, display }
}

/** Converts minor units into the editable display used by parseAmountInput. */
export function minorToInput(minor: number, currency: CurrencyCode, lang: Lang = getLang()): string {
  const sep = separators(lang)
  const d = CURRENCIES[currency].decimals
  const abs = Math.abs(minor)
  const int = Math.floor(abs / 10 ** d).toString().replace(/\B(?=(\d{3})+(?!\d))/g, sep.group)
  if (d === 0) return int
  const frac = (abs % 10 ** d).toString().padStart(d, '0')
  return frac === '00' ? int : `${int}${sep.decimal}${frac}`
}
