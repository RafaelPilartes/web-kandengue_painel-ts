import { adRate } from '@rafaelpilartes/kandengue-shared/functions'
import { formatAmount } from '@/utils/number'
import { formatLuandaDate } from '@/utils/luandaTime'

/** "12,3 %" with one decimal; "—" when there is nothing to divide by. Never "NaN". */
export function formatRate(rate: number | null): string {
  if (rate === null || !Number.isFinite(rate)) return '—'
  return `${(rate * 100).toFixed(1).replace('.', ',')} %`
}

/** Click-through rate: clicks over views, "—" without views. */
export function formatCtr(clicks: number, views: number): string {
  return formatRate(adRate(clicks, views))
}

/** A whole count with the panel's thousands separator. */
export function formatCount(value: number): string {
  return formatAmount(value, { decimals: 0 })
}

/** "01/12/2026 – 31/12/2026", Luanda calendar days. */
export function formatPeriod(start: Date, end: Date): string {
  return `${formatLuandaDate(start)} – ${formatLuandaDate(end)}`
}
