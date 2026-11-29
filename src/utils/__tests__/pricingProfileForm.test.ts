import { describe, expect, it } from 'vitest'
import type { PricingProfileView } from '@/core/interfaces/IPricingRepository'
import {
  BIG_CHANGE_PERCENT,
  bandCoverage,
  bandIndexAtMinute,
  bandOrder,
  bandTitle,
  coverageProblems,
  firstGap,
  buildProfileDiff,
  buildRideEffects,
  changePercent,
  formToInput,
  hasBigChange,
  hasProfileChanges,
  isBigChange,
  mapProfileError,
  previewFare,
  profileToForm
} from '@/utils/pricingProfileForm'
import { simulateFare } from '@/utils/simulateFare'
import { inputToPreviewProfile } from '@/utils/pricingProfileForm'

const PROFILE = {
  id: 'AO-LUA_delivery_motorcycle',
  region: 'AO-LUA',
  ride_type: 'delivery',
  vehicle_type: 'motorcycle',
  active: true,
  version: 7,
  utc_offset_minutes: 60,
  insurance_percent: 5,
  min_fare: 0,
  max_surcharge_percent: 100,
  min_final_fare_percent: 75,
  discount_driver_share_percent: 30,
  payouts: { driver_percent: 80, company_percent: 15, pension_fund_percent: 5 },
  rate_bands: [
    { start_time: '06:30', end_time: '17:31', base_fare: 750, price_per_km: 200, price_per_minute: 50, wait_time_free_minutes: 5 },
    { start_time: '17:31', end_time: '06:30', base_fare: 1000, price_per_km: 250, price_per_minute: 75, wait_time_free_minutes: 5 }
  ]
} as unknown as PricingProfileView

const saved = formToInput(profileToForm(PROFILE))
const withBand = (patch: Partial<(typeof saved.rate_bands)[number]>, index = 0) => ({
  ...saved,
  rate_bands: saved.rate_bands.map((b, i) => (i === index ? { ...b, ...patch } : b))
})

describe('formToInput', () => {
  it('writes the same body the form always wrote', () => {
    expect(saved).toEqual({
      region: 'AO-LUA',
      ride_type: 'delivery',
      vehicle_type: 'motorcycle',
      rate_bands: PROFILE.rate_bands,
      min_fare: 0,
      insurance_percent: 5,
      payouts: { driver_percent: 80, company_percent: 15, pension_fund_percent: 5 },
      max_surcharge_percent: 100,
      min_final_fare_percent: 75,
      discount_driver_share_percent: 30,
      utc_offset_minutes: 60,
      active: true,
      note: undefined
    })
  })

  it('carries the trimmed note and nothing else changes', () => {
    const form = { ...profileToForm(PROFILE), note: '  subida  ' }
    expect(formToInput(form)).toEqual({ ...saved, note: 'subida' })
  })
})

describe('buildProfileDiff', () => {
  it('lists a band name change on its own, so that it can be saved', () => {
    const rows = buildProfileDiff(saved, withBand({ name: 'Hora de ponta' }))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      key: 'band-0-name',
      label: 'Hora de ponta · Nome',
      before: '—',
      after: 'Hora de ponta',
      kind: 'changed'
    })
    expect(buildProfileDiff(withBand({ name: 'Hora de ponta' }), saved)[0]).toMatchObject({
      before: 'Hora de ponta',
      after: '—'
    })
  })

  it('is empty when nothing changed, and the note does not count', () => {
    expect(buildProfileDiff(saved, { ...saved, note: 'x' })).toEqual([])
    expect(hasProfileChanges(saved, saved)).toBe(false)
  })

  it('names the band and the unit of a changed price', () => {
    const rows = buildProfileDiff(saved, withBand({ price_per_km: 250 }))
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ label: '06:30–17:31 · Por km', percent: 25, suspicious: false })
    expect(rows[0]?.before).toContain('200')
    expect(rows[0]?.before).toContain('Kz/km')
    expect(rows[0]?.after).toContain('250')
  })

  it('puts the status first, and marks turning a service off as dangerous', () => {
    const rows = buildProfileDiff(saved, { ...withBand({ base_fare: 800 }), active: false })
    expect(rows[0]).toMatchObject({ label: 'Estado', before: 'Activo', after: 'Inactivo', tone: 'danger' })
    expect(rows).toHaveLength(2)
  })

  it('shows a minimum going from nothing as new, without a percentage', () => {
    const rows = buildProfileDiff(saved, { ...saved, min_fare: 1500 })
    expect(rows[0]).toMatchObject({ label: 'Mínimo por corrida', kind: 'new', percent: null })
    expect(rows[0]?.after).toContain('Kz')
  })

  it('flags a price that moved by more than 50 %', () => {
    const jump = buildProfileDiff(saved, withBand({ price_per_km: 2000 }))
    expect(jump[0]?.suspicious).toBe(true)
    const small = buildProfileDiff(saved, withBand({ price_per_km: 300 }))
    expect(small[0]?.suspicious).toBe(false)
  })

  it('does not flag a percentage field as a price', () => {
    const rows = buildProfileDiff(saved, { ...saved, insurance_percent: 20 })
    expect(rows[0]).toMatchObject({ label: 'Seguro' })
    expect(rows[0]?.suspicious).toBe(false)
  })

  it('reports added and removed bands', () => {
    const removed = buildProfileDiff(saved, { ...saved, rate_bands: [saved.rate_bands[0]!] })
    expect(removed.some(r => r.kind === 'removed')).toBe(true)
  })
})

describe('the 50 % rule', () => {
  it('is strictly above 50, up or down', () => {
    expect(BIG_CHANGE_PERCENT).toBe(50)
    expect(isBigChange(50)).toBe(false)
    expect(isBigChange(50.1)).toBe(true)
    expect(isBigChange(-60)).toBe(true)
    expect(isBigChange(null)).toBe(false)
  })

  it('has no percentage from a zero base', () => {
    expect(changePercent(0, 100)).toBeNull()
    expect(changePercent(200, 250)).toBe(25)
  })
})

describe('buildRideEffects', () => {
  it('takes every figure from simulateFare', () => {
    const effects = buildRideEffects(saved, saved)
    const day = simulateFare({
      profile: inputToPreviewProfile(saved),
      rules: [],
      day_of_week: 1,
      hour: 6,
      minute: 30,
      weather: 'clear',
      distance_km: 2,
      wait_minutes: 0,
      discount: 0
    })
    expect(day.ok).toBe(true)
    expect(effects[0]?.after).toBe(day.ok ? day.fare.total : -1)
    expect(effects[0]?.before).toBe(effects[0]?.after)
    expect(effects.every(e => !e.big)).toBe(true)
  })

  it('warns when a typical ride moves by more than 50 %', () => {
    const tenfold = withBand({ price_per_km: 2000 }, 0)
    const effects = buildRideEffects(saved, tenfold)
    expect(effects[0]?.big).toBe(true)
    expect(hasBigChange(effects, [])).toBe(true)
  })

  it('does not warn for a small change', () => {
    const effects = buildRideEffects(saved, withBand({ price_per_km: 210 }, 0))
    expect(hasBigChange(effects, [])).toBe(false)
  })

  it('has no "before" for a profile that does not exist yet', () => {
    const effects = buildRideEffects(null, saved)
    expect(effects.every(e => e.before === null && e.after !== null)).toBe(true)
  })

  it('has no "before" when the saved profile is inactive (nobody could buy it)', () => {
    const effects = buildRideEffects({ ...saved, active: false }, saved)
    expect(effects.every(e => e.before === null && e.after !== null)).toBe(true)
    expect(effects.every(e => e.percent === null && !e.big)).toBe(true)
  })

  it('puts the night ride in the second band', () => {
    const [short, , long] = buildRideEffects(saved, saved)
    // 2 km by day: 750 + 400 = 1 150, + 5 % insurance; 10 km by night: 1 000 + 2 500.
    expect(short?.after).toBe(1208)
    expect(long?.after).toBe(3675)
  })
})

describe('previewFare', () => {
  it('previews an inactive profile as if it were active', () => {
    const result = previewFare({ ...saved, active: false }, { distance_km: 5, wait_minutes: 0, bandIndex: 0 })
    expect(result.ok).toBe(true)
  })

  it('quotes at the chosen minute, not at the start of the band', () => {
    const atStart = previewFare(saved, { distance_km: 5, wait_minutes: 0, bandIndex: 1 })
    const atNoon = previewFare(saved, { distance_km: 5, wait_minutes: 0, bandIndex: 1, minuteOfDay: 12 * 60 })
    expect(atStart.ok && atNoon.ok).toBe(true)
    if (atStart.ok && atNoon.ok) {
      const utcMinutes = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes()
      expect(utcMinutes(atNoon.now)).toBe(
        (((12 * 60 - saved.utc_offset_minutes) % 1440) + 1440) % 1440
      )
    }
  })

  it('fails with a message, not an exception, on broken bands', () => {
    const result = previewFare({ ...saved, rate_bands: [] }, { distance_km: 5, wait_minutes: 0, bandIndex: 0 })
    expect(result.ok).toBe(false)
  })
})

describe('mapProfileError', () => {
  it('names the field in Portuguese and points at it', () => {
    expect(mapProfileError('driver_percent tem de estar entre 0 e 100')).toMatchObject({
      field: 'driver_percent'
    })
    expect(mapProfileError('driver_percent tem de estar entre 0 e 100').message).toContain('Motorista')
    expect(mapProfileError('Os payouts têm de somar 100%').field).toBe('payouts')
    expect(mapProfileError('Faixa 2: price_per_km tem de ser um número ≥ 0').field).toBe('band-1-price_per_km')
    expect(mapProfileError('As faixas não cobrem o dia inteiro (falta 05:00)').field).toBe('bands')
    expect(mapProfileError('min_fare tem de ser ≥ 0').field).toBe('min_fare')
  })

  it('never shows a code to the admin for a mapped message', () => {
    for (const raw of [
      'insurance_percent tem de estar entre 0 e 100',
      'min_final_fare_percent tem de estar entre 0 e 100',
      'max_surcharge_percent tem de ser ≥ 0',
      'Faixa 1: base_fare tem de ser um número ≥ 0'
    ]) {
      expect(mapProfileError(raw).message).not.toMatch(/_/)
    }
  })

  it('passes an unknown message through with no field', () => {
    expect(mapProfileError('algo novo')).toEqual({ field: null, message: 'algo novo' })
  })
})

describe('band coverage', () => {
  const band = (start_time: string, end_time: string) => ({
    start_time,
    end_time,
    base_fare: 1,
    price_per_km: 1,
    price_per_minute: 1,
    wait_time_free_minutes: 0
  })

  it('draws a full cover as bands only, a midnight crossing as two stretches', () => {
    const segments = bandCoverage(saved.rate_bands)
    expect(segments.every(s => s.kind === 'band')).toBe(true)
    expect(segments.map(s => [s.start, s.end, s.bands[0]])).toEqual([
      [0, 6 * 60 + 30, 1],
      [6 * 60 + 30, 17 * 60 + 31, 0],
      [17 * 60 + 31, 1440, 1]
    ])
    expect(coverageProblems(saved.rate_bands)).toEqual({ gaps: [], overlaps: [] })
  })

  it('finds hours without a band and the first gap, wrapping midnight', () => {
    const bands = [band('06:00', '20:00')]
    const { gaps, overlaps } = coverageProblems(bands)
    expect(overlaps).toEqual([])
    expect(gaps.map(g => [g.start, g.end])).toEqual([
      [0, 360],
      [1200, 1440]
    ])
    expect(firstGap(bands)).toEqual({ start: '20:00', end: '06:00' })
    expect(firstGap(saved.rate_bands)).toBeNull()
  })

  it('finds overlapping hours', () => {
    const bands = [band('06:00', '20:00'), band('18:00', '06:00')]
    const { gaps, overlaps } = coverageProblems(bands)
    expect(gaps).toEqual([])
    expect(overlaps.map(o => [o.start, o.end, o.bands])).toEqual([[1080, 1200, [0, 1]]])
  })

  it('treats equal start and end as the whole day, as the lib does', () => {
    expect(bandCoverage([band('00:00', '00:00')])).toHaveLength(1)
  })

  it('titles an unnamed band by its hours and a named one by its name', () => {
    // Before 7.2.0 the title was derived ("Dia"/"Noite"/"Faixa 06:00–20:00"); old bands now show their hours.
    expect(bandTitle(saved.rate_bands, 0)).toBe('06:30–17:31')
    expect(bandTitle([band('06:00', '20:00'), band('20:00', '06:00')], 1)).toBe('20:00–06:00')
    expect(bandTitle(withBand({ name: 'Hora de ponta' }).rate_bands, 0)).toBe('Hora de ponta')
    expect(bandTitle([], 2)).toBe('Faixa 3')
  })

  it('sorts by start time without touching the order that is written', () => {
    const bands = [band('20:00', '06:00'), band('06:00', '20:00')]
    expect(bandOrder(bands)).toEqual([1, 0])
    expect(bands[0]!.start_time).toBe('20:00')
  })

  it('finds the band of a minute with the lib resolver', () => {
    expect(bandIndexAtMinute(saved.rate_bands, 12 * 60)).toBe(0)
    expect(bandIndexAtMinute(saved.rate_bands, 23 * 60)).toBe(1)
    expect(bandIndexAtMinute([band('06:00', '20:00')], 3 * 60)).toBeNull()
  })
})

describe('band diff', () => {
  const extra = {
    start_time: '12:00',
    end_time: '13:00',
    base_fare: 900,
    price_per_km: 220,
    price_per_minute: 60,
    wait_time_free_minutes: 3
  }

  it('lists an added band with its hours and values', () => {
    const rows = buildProfileDiff(saved, { ...saved, rate_bands: [...saved.rate_bands, extra] })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'new', before: 'Faixa nova' })
    // Unnamed: the hours are the title, shown once.
    expect(rows[0]!.label).toBe('12:00–13:00')
    expect(rows[0]!.after).toContain('900')
    expect(rows[0]!.after).toContain('220')
  })

  it('adds the hours after the name of a named added band', () => {
    const rows = buildProfileDiff(saved, { ...saved, rate_bands: [...saved.rate_bands, { ...extra, name: 'Almoço' }] })
    expect(rows[0]!.label).toBe('Almoço (12:00 → 13:00)')
  })

  it('lists a removed middle band only, not every band after it', () => {
    const three = { ...saved, rate_bands: [saved.rate_bands[0]!, extra, saved.rate_bands[1]!] }
    const rows = buildProfileDiff(three, saved)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'removed', after: 'Faixa removida' })
  })

  it('reads an hours edit as one band changed', () => {
    const rows = buildProfileDiff(saved, withBand({ end_time: '18:00' }, 0))
    expect(rows.some(r => r.label.endsWith('Horas') && r.after === '06:30 → 18:00')).toBe(true)
    expect(rows.some(r => r.kind === 'removed' || r.kind === 'new')).toBe(false)
  })

  it('writes an unchanged form byte for byte', () => {
    expect(formToInput(profileToForm(PROFILE))).toEqual(saved)
    expect(buildProfileDiff(saved, formToInput(profileToForm(PROFILE)))).toEqual([])
  })
})
