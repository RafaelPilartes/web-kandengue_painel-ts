import { describe, expect, it } from 'vitest'
import {
  formatLuandaDate,
  formatLuandaDateTime,
  fromLuandaInput,
  toLuandaInput
} from '../luandaTime'

describe('Luanda datetime-local helpers', () => {
  it('reads an input value on the Luanda clock (UTC+1), not the browser zone', () => {
    // 09:30 in Luanda is 08:30 UTC.
    expect(fromLuandaInput('2026-12-01T09:30')?.toISOString()).toBe(
      '2026-12-01T08:30:00.000Z'
    )
  })

  it('writes an instant back as Luanda wall time', () => {
    expect(toLuandaInput(new Date('2026-12-01T08:30:00.000Z'))).toBe(
      '2026-12-01T09:30'
    )
  })

  it('round-trips, across midnight and a year end', () => {
    for (const value of ['2026-12-31T23:30', '2027-01-01T00:00', '2026-03-01T00:15']) {
      expect(toLuandaInput(fromLuandaInput(value) as Date)).toBe(value)
    }
    // 23:30 in Luanda on the 31st is still the 31st in UTC (22:30).
    expect(fromLuandaInput('2026-12-31T23:30')?.toISOString()).toBe(
      '2026-12-31T22:30:00.000Z'
    )
  })

  it('refuses text that is not a real date and time', () => {
    expect(fromLuandaInput('')).toBeNull()
    expect(fromLuandaInput('2026-12-01')).toBeNull()
    expect(fromLuandaInput('2026-02-31T10:00')).toBeNull()
    expect(fromLuandaInput('2026-12-01T25:00')).toBeNull()
  })

  it('formats on the Luanda clock and shows a dash for a missing date', () => {
    const instant = new Date('2026-12-31T23:30:00.000Z') // 00:30 on 1 Jan in Luanda
    expect(formatLuandaDate(instant)).toBe('01/01/2027')
    expect(formatLuandaDateTime(instant)).toContain('01/01/2027')
    expect(formatLuandaDateTime(instant)).toContain('00:30')
    expect(formatLuandaDate(null)).toBe('—')
    expect(formatLuandaDateTime(new Date('nope'))).toBe('—')
  })
})
