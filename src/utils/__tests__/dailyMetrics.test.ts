import { describe, it, expect } from 'vitest'
import { normaliseMetricsDaily } from '@/core/entities/MetricsDaily'
import {
  byMonth,
  latestComputedAt,
  luandaClock,
  monthKeyLabel,
  monthKeysBetween,
  sumDays,
  sumMap,
  summaryGapWarning,
  summaryGaps,
  expectedDays,
  topDrivers,
  updatedAtLabel
} from '../dailyMetrics'

const day = (id: string, raw: Record<string, unknown> = {}) =>
  normaliseMetricsDaily(id, raw)

const driver = (id: string, fare: number, completed = 1) => ({
  driver_id: id,
  completed,
  fare_total: fare,
  company_earnings: fare / 10,
  driver_earnings: fare / 2
})

// A placeholder: exists, but nothing was computed yet.
const placeholder = day('2026-11-03', { stale: true, stale_marked_at: 1 })

const docs = [
  day('2026-10-31', {
    rides_completed: 4,
    company_earnings: 400,
    fare_total: 4000,
    rides_completed_by_type: { car: 3, moto_taxi: 1 },
    computed_at: new Date('2026-11-01T08:00:00Z'),
    top_drivers: [driver('a', 3000, 3), driver('b', 1000)]
  }),
  day('2026-11-01', {
    rides_completed: 2,
    company_earnings: 150,
    fare_total: 1500,
    rides_completed_by_type: { car: 2 },
    computed_at: new Date('2026-11-02T08:00:00Z'),
    top_drivers: [driver('b', 1200, 2), driver('c', 300)]
  }),
  placeholder
]

describe('normaliseMetricsDaily', () => {
  it('turns a placeholder into zeros', () => {
    expect(placeholder.stale).toBe(true)
    expect(placeholder.rides_completed).toBe(0)
    expect(placeholder.rides_created_by_status.completed).toBe(0)
    expect(placeholder.rides_completed_by_type.delivery).toBe(0)
    expect(placeholder.computed_at).toBeNull()
    expect(placeholder.top_drivers).toEqual([])
  })

  it('drops malformed top driver entries and non-numeric values', () => {
    const d = day('2026-11-04', {
      fare_total: 'oops',
      top_drivers: [{ completed: 1 }, driver('x', 10)]
    })
    expect(d.fare_total).toBe(0)
    expect(d.top_drivers).toHaveLength(1)
  })
})

describe('sumDays', () => {
  it('adds a field over the range, counting a placeholder as 0', () => {
    expect(sumDays(docs, 'rides_completed')).toBe(6)
    expect(sumDays([placeholder], 'fare_total')).toBe(0)
    expect(sumDays([], 'fare_total')).toBe(0)
  })
})

describe('sumMap', () => {
  it('adds a map key by key', () => {
    const total = sumMap(docs, 'rides_completed_by_type')
    expect(total.car).toBe(5)
    expect(total.moto_taxi).toBe(1)
    expect(total.delivery).toBe(0)
  })

  it('is all zeros for a placeholder', () => {
    expect(sumMap([placeholder], 'fare_total_by_vehicle')).toEqual({
      motorcycle: 0,
      car: 0
    })
  })
})

describe('byMonth', () => {
  it('keys by year-month so years never mix', () => {
    const across = [
      day('2025-11-10', { rides_completed: 7 }),
      day('2026-11-10', { rides_completed: 2 }),
      day('2026-11-11', { rides_completed: 3 })
    ]
    expect(byMonth(across, 'rides_completed')).toEqual({
      '2025-11': 7,
      '2026-11': 5
    })
  })

  it('separates months and tolerates placeholders', () => {
    expect(byMonth(docs, 'company_earnings')).toEqual({
      '2026-10': 400,
      '2026-11': 150
    })
  })

  it('totals one entry of a map field', () => {
    expect(byMonth(docs, 'rides_completed_by_type', 'car')).toEqual({
      '2026-10': 3,
      '2026-11': 2
    })
  })
})

describe('topDrivers', () => {
  it('sums per driver over the days and ranks by fare_total', () => {
    const top = topDrivers(docs, 5)
    expect(top.map(t => t.driver_id)).toEqual(['a', 'b', 'c'])
    expect(top[1]).toMatchObject({ driver_id: 'b', fare_total: 2200, completed: 3 })
  })

  it('cuts to n and ignores placeholders', () => {
    expect(topDrivers(docs, 1)).toHaveLength(1)
    expect(topDrivers([placeholder], 5)).toEqual([])
  })
})

describe('latestComputedAt', () => {
  it('returns the newest computed_at', () => {
    expect(latestComputedAt(docs)?.toISOString()).toBe('2026-11-02T08:00:00.000Z')
  })

  it('is null when nothing was computed', () => {
    expect(latestComputedAt([placeholder])).toBeNull()
    expect(latestComputedAt([])).toBeNull()
  })
})

describe('month labels', () => {
  it('lists every month between two days, across a year boundary', () => {
    expect(monthKeysBetween('2025-11-29', '2026-02-01')).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02'
    ])
  })

  it('labels with month and year', () => {
    expect(monthKeyLabel('2026-11')).toContain('2026')
  })

  it('formats the clock in Luanda time', () => {
    expect(luandaClock(new Date('2026-11-28T14:05:00Z'))).toBe('15:05')
  })
})

describe('expectedDays', () => {
  it('lists every day, both ends included, across a month change', () => {
    expect(expectedDays('2026-10-30', '2026-11-02')).toEqual([
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
      '2026-11-02'
    ])
    expect(expectedDays('2026-11-02', '2026-11-02')).toEqual(['2026-11-02'])
    expect(expectedDays('2026-11-03', '2026-11-02')).toEqual([])
  })
})

describe('summaryGaps', () => {
  it('counts missing days and stale placeholders separately', () => {
    // 10-31 and 11-01 are there; 11-02 is missing; 11-03 is a placeholder.
    const gaps = summaryGaps(docs, '2026-10-31', '2026-11-03')
    expect(gaps).toEqual({ missing: 1, stale: 1, incomplete: 2 })
  })

  it('ignores documents outside the range', () => {
    expect(summaryGaps(docs, '2026-10-31', '2026-11-01').incomplete).toBe(0)
  })

  it('treats an empty result as every day missing', () => {
    expect(summaryGaps([], '2026-11-01', '2026-11-03').missing).toBe(3)
  })

  it('does not count the days before the first summary as missing', () => {
    // The range starts well before the platform had rides.
    expect(summaryGaps(docs, '2026-01-01', '2026-11-01').incomplete).toBe(0)
  })
})

describe('summaryGapWarning', () => {
  it('is null when nothing is missing', () => {
    expect(summaryGapWarning({ missing: 0, stale: 0, incomplete: 0 })).toBeNull()
  })

  it('says how many days and that the totals may be incomplete', () => {
    expect(summaryGapWarning({ missing: 1, stale: 2, incomplete: 3 })).toBe(
      '3 dias sem resumo ou por recalcular — os totais podem estar incompletos.'
    )
    expect(summaryGapWarning({ missing: 1, stale: 0, incomplete: 1 })).toBe(
      '1 dia sem resumo ou por recalcular — os totais podem estar incompletos.'
    )
  })
})

describe('updatedAtLabel', () => {
  const now = new Date('2026-11-10T12:00:00Z') // 13:00 in Luanda

  it('is just the time when computed today (Luanda)', () => {
    expect(updatedAtLabel(new Date('2026-11-10T08:05:00Z'), now)).toBe(
      'Dados actualizados às 09:05'
    )
  })

  it('adds the date when computed on another day', () => {
    expect(updatedAtLabel(new Date('2026-11-08T08:05:00Z'), now)).toBe(
      'Dados actualizados a 08/11 às 09:05'
    )
  })

  it('uses the Luanda day, not the UTC one, around midnight', () => {
    // 23:30 UTC on the 9th is 00:30 on the 10th in Luanda: still "today".
    expect(updatedAtLabel(new Date('2026-11-09T23:30:00Z'), now)).toBe(
      'Dados actualizados às 00:30'
    )
  })
})
