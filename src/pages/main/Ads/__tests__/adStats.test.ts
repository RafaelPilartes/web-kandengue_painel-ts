import { describe, expect, it } from 'vitest'
import type { AdStatsDay } from '@/core/entities/Ad'
import {
  STATS_MAX_DAYS,
  buildExportRows,
  defaultStatsRange,
  exportFilename,
  exportPeriod,
  exportTitle,
  fillDays,
  lastDaysRange,
  listDays,
  rangeLength,
  shortDayLabel,
  slugify,
  statsRangeError,
  sumStats
} from '../adStats'

const row = (day: string, v: number, c: number, a = 0, s = 0): AdStatsDay => ({
  ad_id: 'ad1',
  day,
  views: v,
  clicks: c,
  cta_clicks: a,
  story_completions: s
})

describe('ranges', () => {
  it('the default is the last 14 days ending today, both included', () => {
    const range = defaultStatsRange('2026-12-14')
    expect(range).toEqual({ from: '2026-12-01', to: '2026-12-14' })
    expect(rangeLength(range)).toBe(14)
  })

  it('crosses a month and a year', () => {
    expect(lastDaysRange('2027-01-05', 10)).toEqual({ from: '2026-12-27', to: '2027-01-05' })
  })

  it('accepts up to 90 days and refuses 91', () => {
    expect(statsRangeError(lastDaysRange('2026-12-31', STATS_MAX_DAYS))).toBeNull()
    expect(statsRangeError(lastDaysRange('2026-12-31', STATS_MAX_DAYS + 1))).toMatch(/90/)
  })

  it('refuses a range that is back to front, or has a bad day', () => {
    expect(statsRangeError({ from: '2026-12-10', to: '2026-12-01' })).toMatch(/anterior/)
    expect(statsRangeError({ from: '', to: '2026-12-01' })).toMatch(/Indique/)
    expect(statsRangeError({ from: '2026-02-30', to: '2026-03-01' })).toMatch(/Indique/)
  })

  it('a single day is a valid range', () => {
    expect(statsRangeError({ from: '2026-12-01', to: '2026-12-01' })).toBeNull()
    expect(listDays({ from: '2026-12-01', to: '2026-12-01' })).toEqual(['2026-12-01'])
  })
})

describe('fillDays', () => {
  const range = { from: '2026-12-01', to: '2026-12-05' }

  it('has one row per day, with zeros for the days nobody saw the ad', () => {
    const filled = fillDays(range, 'ad1', [row('2026-12-02', 10, 2), row('2026-12-04', 5, 1)])
    expect(filled.map(r => r.day)).toEqual([
      '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'
    ])
    expect(filled.map(r => r.views)).toEqual([0, 10, 0, 5, 0])
    expect(filled[0]).toEqual({ ad_id: 'ad1', day: '2026-12-01', views: 0, clicks: 0, cta_clicks: 0, story_completions: 0 })
  })

  it('drops rows outside the range and keeps the order of the days', () => {
    const filled = fillDays(range, 'ad1', [row('2026-11-30', 99, 9), row('2026-12-06', 99, 9), row('2026-12-05', 1, 0)])
    expect(filled.map(r => r.views)).toEqual([0, 0, 0, 0, 1])
  })

  it('is empty for an invalid range', () => {
    expect(fillDays({ from: '2026-12-05', to: '2026-12-01' }, 'ad1', [])).toEqual([])
  })
})

describe('sumStats', () => {
  it('adds every counter', () => {
    expect(sumStats([row('a', 10, 2, 1, 0), row('b', 5, 1, 1, 3)])).toEqual({
      views: 15, clicks: 3, cta_clicks: 2, story_completions: 3
    })
  })
  it('is zeros for nothing', () => {
    expect(sumStats([])).toEqual({ views: 0, clicks: 0, cta_clicks: 0, story_completions: 0 })
  })
})

describe('labels', () => {
  it('short day label for the chart axis', () => {
    expect(shortDayLabel('2026-12-05')).toBe('5/12')
  })
})

describe('export rows', () => {
  const rows = [row('2026-12-01', 100, 5, 2), row('2026-12-02', 0, 0)]

  it('has the sponsor columns, one line per day and a total', () => {
    const out = buildExportRows(rows, { isStory: false })
    expect(Object.keys(out[0])).toEqual([
      'Dia', 'Vistas', 'Cliques', 'CTR', 'Cliques na acção', 'Taxa de acção'
    ])
    expect(out).toHaveLength(3)
    expect(out[0]).toEqual({
      Dia: '01/12/2026', Vistas: 100, Cliques: 5, CTR: '5,0 %', 'Cliques na acção': 2, 'Taxa de acção': '2,0 %'
    })
  })

  it('a day with no views has a dash for the rates, never NaN', () => {
    const out = buildExportRows(rows, { isStory: false })
    expect(out[1].CTR).toBe('—')
    expect(out[1]['Taxa de acção']).toBe('—')
    expect(JSON.stringify(out)).not.toContain('NaN')
  })

  it('the total line is the sum of the lines above', () => {
    const out = buildExportRows(rows, { isStory: false })
    expect(out[2]).toMatchObject({ Dia: 'Total', Vistas: 100, Cliques: 5, CTR: '5,0 %' })
  })

  it('adds "Histórias concluídas" for a story only', () => {
    const story = buildExportRows([row('2026-12-01', 10, 1, 0, 4)], { isStory: true })
    expect(story[0]['Histórias concluídas']).toBe(4)
    expect(story[1]['Histórias concluídas']).toBe(4)
    expect(buildExportRows(rows, { isStory: false })[0]).not.toHaveProperty('Histórias concluídas')
  })
})

describe('export title, period and file name', () => {
  it('names the ad and the sponsor', () => {
    expect(exportTitle({ title: 'Viaje com 20 %', sponsor: { name: 'Banco Atlântico' } })).toBe(
      'Publicidade: Viaje com 20 % (Banco Atlântico)'
    )
    expect(exportTitle({ title: 'Viaje com 20 %' })).toBe('Publicidade: Viaje com 20 %')
  })

  it('writes the period as dd/mm/yyyy', () => {
    expect(exportPeriod({ from: '2026-12-01', to: '2026-12-14' })).toBe('01/12/2026 a 14/12/2026')
  })

  it('makes a safe file name', () => {
    expect(slugify('Natal 2026 – 20 % de desconto!')).toBe('natal-2026-20-de-desconto')
    expect(slugify('Promoção de Verão')).toBe('promocao-de-verao')
    expect(slugify('???')).toBe('anuncio')
    expect(exportFilename({ title: 'Natal 2026' }, { from: '2026-12-01', to: '2026-12-14' })).toBe(
      'publicidade-natal-2026-2026-12-01-2026-12-14'
    )
  })
})
