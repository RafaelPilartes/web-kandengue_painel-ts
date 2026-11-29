import { describe, it, expect } from 'vitest'
import { promotionQuery } from '../PromotionViewModel'

const now = new Date('2026-11-28T10:00:00Z')

describe('promotionQuery', () => {
  it('maps inactive to active == false by created_at', () => {
    expect(promotionQuery('inactive', 'all', now)).toEqual({
      filters: { active: false },
      orderBy: 'created_at'
    })
  })

  it('maps active to a valid_until lower bound', () => {
    expect(promotionQuery('active', 'all', now)).toEqual({
      filters: { active: true },
      range: { field: 'valid_until', gte: now },
      orderBy: 'valid_until'
    })
  })

  it('maps expired to a valid_until upper bound', () => {
    expect(promotionQuery('expired', 'all', now)).toEqual({
      filters: { active: true },
      range: { field: 'valid_until', lt: now },
      orderBy: 'valid_until'
    })
  })

  it('applies the type filter only without a status filter', () => {
    expect(promotionQuery('all', 'fixed', now).filters).toEqual({
      type: 'fixed'
    })
    expect(promotionQuery('inactive', 'fixed', now).filters).toEqual({
      active: false
    })
    expect(promotionQuery('all', 'all', now).filters).toBeUndefined()
  })
})
