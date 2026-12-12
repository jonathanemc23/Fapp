/** Local-calendar date helpers. Dates are "YYYY-MM-DD" strings, compared lexicographically. */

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

export const PERIOD_LABELS: Record<PeriodPreset, string> = {
  this_month: 'Este mes',
  prev_month: 'Mes anterior',
  last_3: 'Últimos 3 meses',
  last_6: 'Últimos 6 meses',
  this_year: 'Este año',
  custom: 'Personalizado',
}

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

const dayFmt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })
const longDayFmt = new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' })
const monthFmt = new Intl.DateTimeFormat('es-CO', { month: 'short' })
const monthYearFmt = new Intl.DateTimeFormat('es-CO', { month: 'long', year: 'numeric' })

export function formatDate(iso: string): string {
  return dayFmt.format(parseISODate(iso))
}
export function formatMonthShort(key: string): string {
  return monthFmt.format(parseISODate(`${key}-01`)).replace('.', '')
}
export function formatMonthYear(key: string): string {
  return monthYearFmt.format(parseISODate(`${key}-01`))
}
/** "Hoy", "Ayer" or "martes, 9 de diciembre". */
export function formatDayHeading(iso: string, today = todayISO()): string {
  if (iso === today) return 'Hoy'
  const y = parseISODate(today)
  y.setDate(y.getDate() - 1)
  if (iso === toISODate(y)) return 'Ayer'
  const s = longDayFmt.format(parseISODate(iso))
  return s.charAt(0).toUpperCase() + s.slice(1)
}
