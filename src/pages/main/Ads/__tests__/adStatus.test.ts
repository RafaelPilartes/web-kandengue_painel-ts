import { describe, expect, it } from 'vitest'
import { describeVisibility, statusActionsFor } from '../adStatus'

describe('statusActionsFor', () => {
  const targets = (s: Parameters<typeof statusActionsFor>[0]) =>
    statusActionsFor(s).map(a => a.to)

  it('offers only the changes the API accepts from each status', () => {
    expect(targets('draft')).toEqual(['active', 'archived'])
    expect(targets('active')).toEqual(['paused', 'draft', 'archived'])
    expect(targets('paused')).toEqual(['active', 'draft', 'archived'])
  })

  it('an archived ad can only go back to draft', () => {
    expect(targets('archived')).toEqual(['draft'])
    expect(statusActionsFor('archived')[0].label).toBe('Voltar a rascunho')
  })

  it('never offers the status the ad already has', () => {
    for (const s of ['draft', 'active', 'paused', 'archived'] as const) {
      expect(targets(s)).not.toContain(s)
    }
  })

  it('only archiving is a danger action, and every confirm names the ad', () => {
    for (const s of ['draft', 'active', 'paused'] as const) {
      for (const a of statusActionsFor(s)) {
        expect(a.tone).toBe(a.to === 'archived' ? 'danger' : 'primary')
        expect(a.confirmTitle('Natal')).toContain('Natal')
      }
    }
  })
})

describe('describeVisibility', () => {
  const ad = (status: 'draft' | 'active' | 'paused' | 'archived') => ({
    status,
    start_at: new Date('2026-12-01T00:00:00Z'),
    end_at: new Date('2026-12-31T00:00:00Z')
  })
  const during = new Date('2026-12-15T00:00:00Z')

  it('an active ad inside its dates is showing', () => {
    expect(describeVisibility(ad('active'), during)).toEqual({ label: 'A aparecer agora', tone: 'success' })
  })
  it('an active ad outside its dates is not, and says why', () => {
    expect(describeVisibility(ad('active'), new Date('2026-11-01T00:00:00Z')).label).toMatch(/ainda não começou/)
    expect(describeVisibility(ad('active'), new Date('2027-01-01T00:00:00Z')).label).toMatch(/já terminou/)
  })
  it('the end instant itself is already out', () => {
    expect(describeVisibility(ad('active'), new Date('2026-12-31T00:00:00Z')).label).toMatch(/já terminou/)
  })
  it('the other statuses do not show, whatever the date', () => {
    expect(describeVisibility(ad('draft'), during).label).toMatch(/Rascunho/)
    expect(describeVisibility(ad('paused'), during).label).toMatch(/pausa/)
    expect(describeVisibility(ad('archived'), during).label).toMatch(/Arquivado/)
  })
})
