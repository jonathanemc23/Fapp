import type { Frequency } from '@/types/domain'
import { parseISODate, toISODate } from '@/utils/dates'

/**
 * The n-th due date (n = 0 is the start). Monthly and yearly dates keep the start's day,
 * clamped to the month's length: a rule starting Jan 31 falls on Feb 28/29, then Mar 31.
 */
export function occurrence(startDate: string, frequency: Frequency, interval: number, n: number): string {
  const s = parseISODate(startDate)
  if (frequency === 'weekly') return toISODate(new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7 * interval * n))
  const months = (frequency === 'monthly' ? 1 : 12) * interval * n
  const y = s.getFullYear()
  const m = s.getMonth() + months
  const last = new Date(y, m + 1, 0).getDate()
  return toISODate(new Date(y, m, Math.min(s.getDate(), last)))
}

/** Due dates after `after` (exclusive, null = from the start) up to `until` (inclusive), capped at `limit`. */
export function dueDates(
  rule: { startDate: string; frequency: Frequency; interval: number; endDate: string | null },
  after: string | null,
  until: string,
  limit = 400,
): string[] {
  const out: string[] = []
  const end = rule.endDate && rule.endDate < until ? rule.endDate : until
  for (let n = 0; out.length < limit; n++) {
    const d = occurrence(rule.startDate, rule.frequency, rule.interval, n)
    if (d > end) break
    if (after === null || d > after) out.push(d)
  }
  return out
}

/** The next due date strictly after `after` (or from the start), or null when the rule has ended. */
export function nextDue(rule: { startDate: string; frequency: Frequency; interval: number; endDate: string | null }, after: string | null): string | null {
  for (let n = 0; n < 5000; n++) {
    const d = occurrence(rule.startDate, rule.frequency, rule.interval, n)
    if (rule.endDate && d > rule.endDate) return null
    if (after === null || d > after) return d
  }
  return null
}
