import { describe, it, expect } from 'vitest'
import { normaliseMetricsDaily } from '@/core/entities/MetricsDaily'
import { cardsFromPersonTotals, cardsFromSummaries } from '../financeCards'

const day = (id: string, raw: Record<string, unknown> = {}) =>
  normaliseMetricsDaily(id, raw)

describe('cardsFromSummaries', () => {
  it('maps each card to its summary field over the range', () => {
    const cards = cardsFromSummaries([
      day('2026-11-01', {
        fare_total: 5000,
        gross_amount_total: 5500,
        company_earnings: 500,
        driver_earnings: 4000,
        pension_fund: 100,
        rides_completed: 3,
        topups_total: 20000,
        topups_count: 2
      }),
      day('2026-11-02', {
        fare_total: 1000,
        gross_amount_total: 1000,
        company_earnings: 100,
        driver_earnings: 800,
        pension_fund: 20,
        rides_completed: 1,
        topups_total: 0,
        topups_count: 0
      }),
      day('2026-11-03', { stale: true })
    ])
    expect(cards).toEqual({
      paid: 6000,
      gross: 6500,
      company: 600,
      driver: 4800,
      pension: 120,
      ridesCompleted: 4,
      topupsTotal: 20000,
      topupsCount: 2
    })
  })

  it('is all zeros for an empty range', () => {
    const cards = cardsFromSummaries([])
    expect(cards.paid).toBe(0)
    expect(cards.ridesCompleted).toBe(0)
    expect(cards.topupsTotal).toBe(0)
  })
})

describe('cardsFromPersonTotals', () => {
  const rides = { n: 7, paid: 9000, company: 900, driver: 7000, pension: 90 }

  it('maps the aggregates and has no gross', () => {
    expect(cardsFromPersonTotals(rides, { n: 2, total: 15000 })).toEqual({
      paid: 9000,
      gross: null,
      company: 900,
      driver: 7000,
      pension: 90,
      ridesCompleted: 7,
      topupsTotal: 15000,
      topupsCount: 2
    })
  })

  it('leaves the top-ups unknown when there are none to read (a passenger)', () => {
    const cards = cardsFromPersonTotals(rides, null)
    expect(cards.topupsTotal).toBeNull()
    expect(cards.topupsCount).toBeNull()
  })
})
