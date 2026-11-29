import {
  addDays,
  adRate,
  normalizeSearchName
} from '@rafaelpilartes/kandengue-shared/functions'
import type { AdStatsDay, AdStatsTotal } from '@/core/entities/Ad'
import { formatRate } from './adFormat'

/** The widest range the screen reads: one row per day, inside the DAO's limit of 100. */
export const STATS_MAX_DAYS = 90
export const STATS_DEFAULT_DAYS = 14

export interface StatsRange {
  /** First Luanda day, 'YYYY-MM-DD'. */
  from: string
  /** Last Luanda day, inclusive. */
  to: string
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MS_PER_DAY = 86_400_000

/** Days since the epoch of a 'YYYY-MM-DD', or null when it is not a real day. */
function dayNumber(day: string): number | null {
  const m = DAY_RE.exec(day)
  if (!m) return null
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const back = new Date(ms).toISOString().slice(0, 10)
  return back === day ? ms / MS_PER_DAY : null
}

/** The last `days` days ending today, today included. */
export function lastDaysRange(today: string, days: number): StatsRange {
  return { from: addDays(today, -(days - 1)), to: today }
}

export function defaultStatsRange(today: string): StatsRange {
  return lastDaysRange(today, STATS_DEFAULT_DAYS)
}

/** How many days the range covers, both ends included; null when a day is invalid. */
export function rangeLength(range: StatsRange): number | null {
  const a = dayNumber(range.from)
  const b = dayNumber(range.to)
  return a === null || b === null ? null : b - a + 1
}

/** The sentence to show when the range cannot be read, or null when it can. */
export function statsRangeError(range: StatsRange): string | null {
  const length = rangeLength(range)
  if (length === null) return 'Indique o primeiro e o último dia.'
  if (length < 1) return 'O primeiro dia tem de ser anterior ao último.'
  if (length > STATS_MAX_DAYS)
    return `O intervalo pode ter no máximo ${STATS_MAX_DAYS} dias.`
  return null
}

/** Every day of the range, oldest first. Empty when the range is invalid. */
export function listDays(range: StatsRange): string[] {
  const length = rangeLength(range)
  if (length === null || length < 1) return []
  return Array.from({ length }, (_, i) => addDays(range.from, i))
}

/**
 * One row per day of the range: a day with no document (nobody saw the ad) is
 * a row of zeros, so the chart and the table have no holes. Rows outside the
 * range are dropped.
 */
export function fillDays(
  range: StatsRange,
  adId: string,
  rows: readonly AdStatsDay[]
): AdStatsDay[] {
  const byDay = new Map(rows.map(r => [r.day, r]))
  return listDays(range).map(
    day =>
      byDay.get(day) ?? {
        ad_id: adId,
        day,
        views: 0,
        clicks: 0,
        cta_clicks: 0,
        story_completions: 0
      }
  )
}

/**
 * The totals of a complete daily series. ⚠️ Views are counted once per person
 * per day, so the total of several days is NOT the number of different people.
 * The series is bounded (≤ 90 rows) and shown in full beside these totals, so
 * the figures always match the table and the export.
 */
export function sumStats(rows: readonly AdStatsDay[]): AdStatsTotal {
  const total: AdStatsTotal = {
    views: 0,
    clicks: 0,
    cta_clicks: 0,
    story_completions: 0
  }
  for (const row of rows) {
    total.views += row.views
    total.clicks += row.clicks
    total.cta_clicks += row.cta_clicks
    total.story_completions += row.story_completions
  }
  return total
}

/** 'YYYY-MM-DD' to 'D/M' for a chart axis. */
export function shortDayLabel(day: string): string {
  const [, m, d] = day.split('-')
  return `${Number(d)}/${Number(m)}`
}

/** 'YYYY-MM-DD' to 'DD/MM/YYYY'. */
export function longDayLabel(day: string): string {
  const [y, m, d] = day.split('-')
  return `${d}/${m}/${y}`
}

export const NOTE_VIEWS_PER_DAY =
  'As vistas contam uma vez por pessoa por dia; a soma de vários dias não é o número de pessoas diferentes.'

/**
 * The rows of the sponsor's spreadsheet: one per day plus a total line. The
 * keys are the column headers, in order. "Histórias concluídas" only exists
 * for a story, where it means something.
 */
export function buildExportRows(
  rows: readonly AdStatsDay[],
  opts: { isStory: boolean }
): Record<string, string | number>[] {
  const line = (
    label: string,
    v: AdStatsTotal
  ): Record<string, string | number> => ({
    Dia: label,
    Vistas: v.views,
    Cliques: v.clicks,
    CTR: formatRate(adRate(v.clicks, v.views)),
    'Cliques na acção': v.cta_clicks,
    'Taxa de acção': formatRate(adRate(v.cta_clicks, v.views)),
    ...(opts.isStory ? { 'Histórias concluídas': v.story_completions } : {})
  })
  return [
    ...rows.map(r => line(longDayLabel(r.day), r)),
    line('Total', sumStats(rows))
  ]
}

/** "Natal 2026 – 20 %" to "natal-2026-20", for a file name. */
export function slugify(text: string): string {
  return (
    normalizeSearchName(text)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'anuncio'
  )
}

/** The title row of the sponsor's spreadsheet: the ad, and who paid for it. */
export function exportTitle(ad: {
  title: string
  sponsor?: { name: string }
}): string {
  return `Publicidade: ${ad.title}${ad.sponsor?.name ? ` (${ad.sponsor.name})` : ''}`
}

export function exportFilename(
  ad: { title: string },
  range: StatsRange
): string {
  return `publicidade-${slugify(ad.title)}-${range.from}-${range.to}`
}

/** "01/12/2026 a 14/12/2026". */
export function exportPeriod(range: StatsRange): string {
  return `${longDayLabel(range.from)} a ${longDayLabel(range.to)}`
}
