import {
  addDays,
  luandaDayOf
} from '@rafaelpilartes/kandengue-shared/functions'
import type {
  DailyMapField,
  DailyNumericField,
  DailyTopDriver,
  MetricsDailyDoc
} from '@/core/entities/MetricsDaily'

/**
 * Pure folds over the `metrics_daily` documents of a range. Every input is a
 * normalised document, but each helper still reads defensively: a day can be a
 * placeholder, and a missing number is 0.
 */

/** Sum of one scalar field over the range. */
export function sumDays(
  docs: readonly MetricsDailyDoc[],
  field: DailyNumericField
): number {
  let total = 0
  for (const doc of docs) total += doc[field] ?? 0
  return total
}

/** Sum of a breakdown map over the range, key by key. */
export function sumMap<F extends DailyMapField>(
  docs: readonly MetricsDailyDoc[],
  field: F
): MetricsDailyDoc[F] {
  const out: Record<string, number> = {}
  for (const doc of docs) {
    for (const [key, value] of Object.entries(doc[field] ?? {})) {
      out[key] = (out[key] ?? 0) + (value ?? 0)
    }
  }
  return out as MetricsDailyDoc[F]
}

/**
 * Totals per calendar month, keyed 'YYYY-MM' so two years never mix. Pass a
 * map field and a `key` to total one entry of that map instead (for example
 * `byMonth(docs, 'fare_total_by_type', 'car')`).
 */
export function byMonth(
  docs: readonly MetricsDailyDoc[],
  field: DailyNumericField | DailyMapField,
  key?: string
): Record<string, number> {
  const out: Record<string, number> = {}
  for (const doc of docs) {
    const month = doc.day.slice(0, 7)
    const raw = doc[field] as unknown
    const value =
      typeof raw === 'number'
        ? raw
        : key
          ? ((raw as Record<string, number> | undefined)?.[key] ?? 0)
          : 0
    out[month] = (out[month] ?? 0) + value
  }
  return out
}

/** Per-day top drivers summed over the range, ranked by what they billed. */
export function topDrivers(
  docs: readonly MetricsDailyDoc[],
  n: number
): DailyTopDriver[] {
  const byId = new Map<string, DailyTopDriver>()
  for (const doc of docs) {
    for (const entry of doc.top_drivers ?? []) {
      const sum = byId.get(entry.driver_id) ?? {
        driver_id: entry.driver_id,
        completed: 0,
        fare_total: 0,
        company_earnings: 0,
        driver_earnings: 0
      }
      sum.completed += entry.completed ?? 0
      sum.fare_total += entry.fare_total ?? 0
      sum.company_earnings += entry.company_earnings ?? 0
      sum.driver_earnings += entry.driver_earnings ?? 0
      byId.set(entry.driver_id, sum)
    }
  }
  return [...byId.values()]
    .sort((a, b) => b.fare_total - a.fare_total)
    .slice(0, n)
}

/** The most recent `computed_at` of the range, or null when none was computed. */
export function latestComputedAt(
  docs: readonly MetricsDailyDoc[]
): Date | null {
  let latest: Date | null = null
  for (const doc of docs) {
    if (doc.computed_at && (!latest || doc.computed_at > latest)) {
      latest = doc.computed_at
    }
  }
  return latest
}

/** Every 'YYYY-MM' from the month of `fromDay` to the month of `toDay`. */
export function monthKeysBetween(fromDay: string, toDay: string): string[] {
  const keys: string[] = []
  let year = Number(fromDay.slice(0, 4))
  let month = Number(fromDay.slice(5, 7))
  const endYear = Number(toDay.slice(0, 4))
  const endMonth = Number(toDay.slice(5, 7))
  while (year < endYear || (year === endYear && month <= endMonth)) {
    keys.push(`${year}-${String(month).padStart(2, '0')}`)
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }
  return keys
}

/** 'YYYY-MM' as "nov. de 2026" — the year is always there. */
export function monthKeyLabel(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('pt-PT', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
}

/** "HH:MM" of an instant, in Luanda time (UTC+1, no DST). */
export function luandaClock(date: Date): string {
  return date.toLocaleTimeString('pt-PT', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Africa/Luanda'
  })
}

/** The Luanda days from `fromDay` to `toDay`, both included ([] when inverted). */
export function expectedDays(fromDay: string, toDay: string): string[] {
  const days: string[] = []
  for (let d = fromDay; d <= toDay; d = addDays(d, 1)) days.push(d)
  return days
}

export interface SummaryGaps {
  /** Days of the range with no summary document at all. */
  missing: number
  /** Days with a placeholder still waiting to be recomputed. */
  stale: number
  /** `missing + stale`: days whose figures are not in the totals. */
  incomplete: number
}

/**
 * How many days of the range the totals are NOT built from. A missing day and
 * a stale placeholder both add 0 to a sum, so without this the total reads as
 * complete when it is not.
 */
export function summaryGaps(
  docs: readonly MetricsDailyDoc[],
  fromDay: string,
  toDay: string
): SummaryGaps {
  const byDay = new Map(docs.map(d => [d.day, d]))
  // Days before the first summary that exists are the platform's history
  // before it had rides (the backfill starts at the oldest ride), not gaps.
  // With no summary at all, every day counts as missing.
  const firstDay = docs.reduce<string | null>(
    (min, d) => (min === null || d.day < min ? d.day : min),
    null
  )
  const start = firstDay !== null && firstDay > fromDay ? firstDay : fromDay
  let missing = 0
  let stale = 0
  for (const day of expectedDays(start, toDay)) {
    const doc = byDay.get(day)
    if (!doc) missing += 1
    else if (doc.stale === true) stale += 1
  }
  return { missing, stale, incomplete: missing + stale }
}

/** The warning to show for `gaps`, or null when every day is there. */
export function summaryGapWarning(gaps: SummaryGaps): string | null {
  if (gaps.incomplete === 0) return null
  const days = gaps.incomplete === 1 ? '1 dia' : `${gaps.incomplete} dias`
  return `${days} sem resumo ou por recalcular — os totais podem estar incompletos.`
}

/**
 * "Dados actualizados às HH:MM" for today (Luanda), and with the date
 * ("a DD/MM às HH:MM") for any other day, so an old figure never looks fresh.
 */
export function updatedAtLabel(computedAt: Date, now: Date = new Date()): string {
  const day = luandaDayOf(computedAt)
  const clock = luandaClock(computedAt)
  if (day === luandaDayOf(now)) return `Dados actualizados às ${clock}`
  return `Dados actualizados a ${day.slice(8, 10)}/${day.slice(5, 7)} às ${clock}`
}
