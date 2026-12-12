/** Local-calendar date helpers. Dates are "YYYY-MM-DD" strings, compared lexicographically. */
import { getLang, localeOf, t } from '@/i18n'

const pad = (n: number) => String(n).padStart(2, '0')

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false
  return toISODate(parseISODate(iso)) === iso
}

export function startOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), 1)
}
export function endOfMonth(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0)
}
export function addMonths(d: Date, n: number): Date {
  return new Date(d.getFullYear(), d.getMonth() + n, 1)
}
export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

export interface DateRange {
  start: string
  end: string
}

export type PeriodPreset = 'this_month' | 'prev_month' | 'last_3' | 'last_6' | 'this_year' | 'custom'

export const PERIOD_PRESETS: PeriodPreset[] = ['this_month', 'prev_month', 'last_3', 'last_6', 'this_year', 'custom']

/** Inclusive date range for a preset. "Last N months" includes the current month. */
export function rangeForPreset(preset: Exclude<PeriodPreset, 'custom'>, today = new Date()): DateRange {
  switch (preset) {
    case 'this_month':
      return { start: toISODate(startOfMonth(today)), end: toISODate(endOfMonth(today)) }
    case 'prev_month': {
      const p = addMonths(today, -1)
      return { start: toISODate(p), end: toISODate(endOfMonth(p)) }
    }
    case 'last_3':
      return { start: toISODate(addMonths(today, -2)), end: toISODate(endOfMonth(today)) }
    case 'last_6':
      return { start: toISODate(addMonths(today, -5)), end: toISODate(endOfMonth(today)) }
    case 'this_year':
      return { start: `${today.getFullYear()}-01-01`, end: `${today.getFullYear()}-12-31` }
  }
}

/** Month keys ("YYYY-MM") from start to end, inclusive. */
export function monthsBetween(start: string, end: string): string[] {
  const out: string[] = []
  let d = startOfMonth(parseISODate(start))
  const last = monthKey(end)
  while (monthKey(toISODate(d)) <= last) {
    out.push(monthKey(toISODate(d)))
    d = addMonths(d, 1)
  }
  return out
}

const fmtCache = new Map<string, Intl.DateTimeFormat>()
function fmt(kind: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${getLang()}-${kind}`
  let f = fmtCache.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat(localeOf(), opts)
    fmtCache.set(key, f)
  }
  return f
}
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function formatDate(iso: string): string {
  return fmt('day', { day: 'numeric', month: 'short', year: 'numeric' }).format(parseISODate(iso))
}
export function formatMonthShort(key: string): string {
  return fmt('month', { month: 'short' }).format(parseISODate(`${key}-01`)).replace('.', '')
}
export function formatMonthYear(key: string): string {
  return capitalize(fmt('monthYear', { month: 'long', year: 'numeric' }).format(parseISODate(`${key}-01`)))
}
/** "Today", "Yesterday" or "Tuesday, December 9". */
export function formatDayHeading(iso: string, today = todayISO()): string {
  if (iso === today) return t('date.today')
  const y = parseISODate(today)
  y.setDate(y.getDate() - 1)
  if (iso === toISODate(y)) return t('date.yesterday')
  return capitalize(fmt('long', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseISODate(iso)))
}
