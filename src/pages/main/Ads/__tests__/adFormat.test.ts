import { describe, expect, it } from 'vitest'
import { formatCount, formatCtr, formatPeriod, formatRate } from '../adFormat'

describe('formatRate', () => {
  it('writes a percentage with one decimal and a comma', () => {
    expect(formatRate(0.1234)).toBe('12,3 %')
    expect(formatRate(0)).toBe('0,0 %')
    expect(formatRate(1)).toBe('100,0 %')
    expect(formatRate(0.0449)).toBe('4,5 %')
  })

  it('is a dash when there is no rate, never NaN', () => {
    expect(formatRate(null)).toBe('—')
    expect(formatRate(Number.NaN)).toBe('—')
    expect(formatRate(Number.POSITIVE_INFINITY)).toBe('—')
  })
})

describe('formatCtr', () => {
  it('is clicks over views', () => {
    expect(formatCtr(5, 100)).toBe('5,0 %')
    expect(formatCtr(1, 3)).toBe('33,3 %')
  })

  it('is a dash with no views (the lib returns null), even with clicks', () => {
    expect(formatCtr(0, 0)).toBe('—')
    expect(formatCtr(3, 0)).toBe('—')
    expect(formatCtr(0, 0)).not.toMatch(/NaN/)
  })
})

describe('formatCount and formatPeriod', () => {
  it('groups thousands', () => {
    expect(formatCount(1234567)).toBe('1 234 567')
    expect(formatCount(0)).toBe('0')
  })

  it('writes the period on Luanda days', () => {
    expect(
      formatPeriod(new Date('2026-12-01T08:00:00Z'), new Date('2026-12-31T22:30:00Z'))
    ).toBe('01/12/2026 – 31/12/2026')
  })
})
