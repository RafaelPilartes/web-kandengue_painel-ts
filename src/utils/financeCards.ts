import type { MetricsDailyDoc } from '@/core/entities/MetricsDaily'
import { sumDays } from '@/utils/dailyMetrics'

/** What the finance cards show, whichever way the numbers were obtained. */
export interface FinanceCards {
  /** What the customers paid (`fare_total`). */
  paid: number
  /** Before discounts (`gross_amount_total`); null when the source has none. */
  gross: number | null
  company: number
  driver: number
  pension: number
  ridesCompleted: number
  /** Credited to wallets; null when it could not be worked out. */
  topupsTotal: number | null
  topupsCount: number | null
}

/** The server-side aggregates of one person's completed rides in a range. */
export interface PersonRideTotals {
  n: number
  paid: number
  company: number
  driver: number
  pension: number
}

/** The server-side aggregates of the wallet top-ups credited to one driver. */
export interface PersonTopupTotals {
  n: number
  total: number
}

/** Cards from the `metrics_daily` documents of the range. */
export function cardsFromSummaries(docs: readonly MetricsDailyDoc[]): FinanceCards {
  return {
    paid: sumDays(docs, 'fare_total'),
    gross: sumDays(docs, 'gross_amount_total'),
    company: sumDays(docs, 'company_earnings'),
    driver: sumDays(docs, 'driver_earnings'),
    pension: sumDays(docs, 'pension_fund'),
    ridesCompleted: sumDays(docs, 'rides_completed'),
    topupsTotal: sumDays(docs, 'topups_total'),
    topupsCount: sumDays(docs, 'topups_count')
  }
}

/** Cards of one person, from direct aggregates (no summary exists per person). */
export function cardsFromPersonTotals(
  rides: PersonRideTotals,
  topups: PersonTopupTotals | null
): FinanceCards {
  return {
    paid: rides.paid,
    gross: null,
    company: rides.company,
    driver: rides.driver,
    pension: rides.pension,
    ridesCompleted: rides.n,
    topupsTotal: topups ? topups.total : null,
    topupsCount: topups ? topups.n : null
  }
}
