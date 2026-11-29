import {
  DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT,
  DEFAULT_MIN_FINAL_FARE_PERCENT,
  DEFAULT_REGION
} from '@rafaelpilartes/kandengue-shared/constants'
import type {
  RideType,
  VehicleType
} from '@rafaelpilartes/kandengue-shared/enums'
import {
  parseClockTime,
  pricingProfileId,
  resolveRateBand
} from '@rafaelpilartes/kandengue-shared/functions'
import type {
  PricingProfileInterface,
  RateBandInterface
} from '@rafaelpilartes/kandengue-shared/interfaces'
import type {
  PricingProfileInput,
  PricingProfileView
} from '@/core/interfaces/IPricingRepository'
import { formatAmount, formatKwanza } from '@/utils/number'
import { simulateFare, type SimulationResult } from '@/utils/simulateFare'

/*
 * The pricing profile form, without React: the state shape, its two
 * conversions, the field-by-field diff, the three typical rides and the
 * Portuguese names for the lib's validation messages.
 *
 * ⚠️ **No fare formula lives here.** Every Kz figure of the preview and of the
 * review modal comes out of `simulateFare`, which calls the lib's
 * `buildPricingSnapshot` + `computeFare` — the same code the server runs when
 * it quotes.
 */

// The production delivery bands, as the starting point of a new profile.
export const DEFAULT_BANDS: RateBandInterface[] = [
  { start_time: '06:30', end_time: '17:31', base_fare: 750, price_per_km: 200, price_per_minute: 50, wait_time_free_minutes: 5 },
  { start_time: '17:31', end_time: '06:30', base_fare: 1000, price_per_km: 250, price_per_minute: 75, wait_time_free_minutes: 5 }
]

export type FormState = {
  region: string
  ride_type: RideType
  vehicle_type: VehicleType
  rate_bands: RateBandInterface[]
  min_fare: number
  insurance_percent: number
  driver_percent: number
  company_percent: number
  pension_fund_percent: number
  max_surcharge_percent: number
  min_final_fare_percent: number
  discount_driver_share_percent: number
  utc_offset_minutes: number
  active: boolean
  note: string
}

export const emptyState: FormState = {
  region: DEFAULT_REGION,
  ride_type: 'delivery',
  vehicle_type: 'motorcycle',
  rate_bands: DEFAULT_BANDS,
  min_fare: 0,
  insurance_percent: 5,
  driver_percent: 80,
  company_percent: 15,
  pension_fund_percent: 5,
  max_surcharge_percent: 100,
  min_final_fare_percent: DEFAULT_MIN_FINAL_FARE_PERCENT,
  discount_driver_share_percent: DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT,
  utc_offset_minutes: 60,
  active: false,
  note: ''
}

export function profileToForm(p: PricingProfileView): FormState {
  return {
    region: p.region,
    ride_type: p.ride_type,
    vehicle_type: p.vehicle_type,
    rate_bands: p.rate_bands,
    min_fare: p.min_fare,
    insurance_percent: p.insurance_percent,
    driver_percent: p.payouts.driver_percent,
    company_percent: p.payouts.company_percent,
    pension_fund_percent: p.payouts.pension_fund_percent,
    max_surcharge_percent: p.max_surcharge_percent,
    min_final_fare_percent: p.min_final_fare_percent ?? DEFAULT_MIN_FINAL_FARE_PERCENT,
    discount_driver_share_percent:
      p.discount_driver_share_percent ?? DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT,
    utc_offset_minutes: p.utc_offset_minutes,
    active: p.active,
    note: ''
  }
}

/** What is written. Unchanged by the review step: same body, byte for byte. */
export function formToInput(form: FormState): PricingProfileInput {
  return {
    region: form.region.trim(),
    ride_type: form.ride_type,
    vehicle_type: form.vehicle_type,
    rate_bands: form.rate_bands,
    min_fare: Number(form.min_fare),
    insurance_percent: Number(form.insurance_percent),
    payouts: {
      driver_percent: Number(form.driver_percent),
      company_percent: Number(form.company_percent),
      pension_fund_percent: Number(form.pension_fund_percent)
    },
    max_surcharge_percent: Number(form.max_surcharge_percent),
    min_final_fare_percent: Number(form.min_final_fare_percent),
    discount_driver_share_percent: Number(form.discount_driver_share_percent),
    utc_offset_minutes: Number(form.utc_offset_minutes),
    active: form.active,
    note: form.note.trim() || undefined
  }
}

/* ───────────────────────────── bands ───────────────────────────── */

const NOON = 12 * 60
const MIDNIGHT = 0

function bandIndexAt(bands: RateBandInterface[], minute: number): number {
  try {
    const band = resolveRateBand(bands, { day_of_week: 1, minute_of_day: minute })
    return bands.indexOf(band)
  } catch {
    return -1
  }
}

/**
 * "Dia" / "Noite" for the usual pair of bands (the one holding noon, the one
 * holding midnight); "Faixa N" when the bands are something else, or invalid.
 */
export function bandName(bands: RateBandInterface[], index: number): string {
  if (bands.length === 2) {
    const day = bandIndexAt(bands, NOON)
    const night = bandIndexAt(bands, MIDNIGHT)
    if (day !== -1 && night !== -1 && day !== night) {
      if (index === day) return 'Dia'
      if (index === night) return 'Noite'
    }
  }
  return `Faixa ${index + 1}`
}

/** `06:30 → 17:31`, the title of a band's card. */
export function bandHours(band: RateBandInterface): string {
  return `${band.start_time} → ${band.end_time}`
}

/**
 * The name shown to the admin: "Dia" / "Noite" for the usual pair, otherwise
 * "Faixa 06:00–20:00". Bands have no stored name; this is derived from hours.
 */
export function bandTitle(bands: RateBandInterface[], index: number): string {
  const named = bandName(bands, index)
  const band = bands[index]
  if (!named.startsWith('Faixa') || !band) return named
  return `Faixa ${band.start_time}–${band.end_time}`
}

/** The indexes of `bands`, earliest start first (the order is display-only). */
export function bandOrder(bands: RateBandInterface[]): number[] {
  const start = (b: RateBandInterface) => {
    try {
      return parseClockTime(b.start_time as Parameters<typeof parseClockTime>[0])
    } catch {
      return Number.MAX_SAFE_INTEGER
    }
  }
  return bands.map((_, i) => i).sort((a, b) => start(bands[a]!) - start(bands[b]!) || a - b)
}

const MINUTES_PER_DAY = 24 * 60

export function minutesToClock(minute: number): string {
  const m = ((Math.round(minute) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

/** A run of minutes `[start, end)` of one day covered by the same bands. */
export type CoverageSegment = {
  start: number
  end: number
  /** Indexes of the bands covering it: none = gap, more than one = overlap. */
  bands: number[]
  kind: 'band' | 'gap' | 'overlap'
}

/**
 * Which bands cover each minute of the day, as runs. A band that crosses
 * midnight shows up as two segments. The window logic is the lib's own
 * (`resolveRateBand` on a one-band list), so this never disagrees with it.
 */
export function bandCoverage(bands: RateBandInterface[]): CoverageSegment[] {
  const covering: number[][] = Array.from({ length: MINUTES_PER_DAY }, () => [])
  bands.forEach((band, i) => {
    for (let m = 0; m < MINUTES_PER_DAY; m++) {
      try {
        resolveRateBand([band], { day_of_week: 1, minute_of_day: m })
        covering[m]!.push(i)
      } catch {
        // not covered by this band (or hours not valid yet)
      }
    }
  })
  const segments: CoverageSegment[] = []
  let from = 0
  for (let m = 1; m <= MINUTES_PER_DAY; m++) {
    const same =
      m < MINUTES_PER_DAY && covering[m]!.join(',') === covering[from]!.join(',')
    if (same) continue
    const list = covering[from]!
    segments.push({
      start: from,
      end: m,
      bands: list,
      kind: list.length === 0 ? 'gap' : list.length === 1 ? 'band' : 'overlap'
    })
    from = m
  }
  return segments
}

/** The hours of the first uncovered stretch (wrapping midnight), or `null`. */
export function firstGap(bands: RateBandInterface[]): { start: string; end: string } | null {
  const gaps = bandCoverage(bands).filter(s => s.kind === 'gap')
  if (gaps.length === 0) return null
  const first = gaps[0]!
  const last = gaps[gaps.length - 1]!
  // A gap touching both ends of the day is one stretch across midnight.
  if (gaps.length > 1 && first.start === 0 && last.end === MINUTES_PER_DAY) {
    return { start: minutesToClock(last.start), end: minutesToClock(first.end) }
  }
  return { start: minutesToClock(first.start), end: minutesToClock(first.end) }
}

/** Overlapping and uncovered stretches, for the text under the 24 h bar. */
export function coverageProblems(bands: RateBandInterface[]): {
  gaps: CoverageSegment[]
  overlaps: CoverageSegment[]
} {
  const segments = bandCoverage(bands)
  return {
    gaps: segments.filter(s => s.kind === 'gap'),
    overlaps: segments.filter(s => s.kind === 'overlap')
  }
}

/** The band at `minute` of the day, or `null` when none (or several: the first wins as in the lib). */
export function bandIndexAtMinute(bands: RateBandInterface[], minute: number): number | null {
  const index = bandIndexAt(bands, minute)
  return index === -1 ? null : index
}

/** "750 Kz · 200 Kz/km · 50 Kz/min · 5 min grátis", for cards and the review. */
export function bandValues(band: RateBandInterface): string {
  return [
    formatWithUnit(band.base_fare, 'Kz'),
    formatWithUnit(band.price_per_km, 'Kz/km'),
    formatWithUnit(band.price_per_minute, 'Kz/min'),
    `${formatWithUnit(band.wait_time_free_minutes, 'min')} grátis`
  ].join(' · ')
}

/* ───────────────────────────── labels ───────────────────────────── */

type Unit = 'Kz' | 'Kz/km' | 'Kz/min' | '%' | 'min'

const num = (v: number) =>
  formatAmount(v, { decimals: Number.isInteger(v) ? 0 : 2 })

export function formatWithUnit(value: number, unit: Unit): string {
  if (unit === 'Kz') return formatKwanza(value)
  return `${num(value)} ${unit}`
}

const NBSP = '\u00a0'

/** One edited number: where it lives in the input, what it is called, its unit. */
export type NumberFieldSpec = {
  key: string
  label: string
  unit: Unit
  /** A price: a big jump asks for a second look. */
  isPrice?: boolean
  read: (input: PricingProfileInput) => number
}

export const PROFILE_NUMBER_FIELDS: NumberFieldSpec[] = [
  { key: 'min_fare', label: 'Mínimo por corrida', unit: 'Kz', isPrice: true, read: i => i.min_fare },
  { key: 'insurance_percent', label: 'Seguro', unit: '%', read: i => i.insurance_percent },
  { key: 'driver_percent', label: 'Motorista recebe', unit: '%', read: i => i.payouts.driver_percent },
  { key: 'company_percent', label: 'Empresa recebe', unit: '%', read: i => i.payouts.company_percent },
  { key: 'pension_fund_percent', label: 'Fundo de pensões recebe', unit: '%', read: i => i.payouts.pension_fund_percent },
  { key: 'max_surcharge_percent', label: 'Tecto dos acréscimos', unit: '%', read: i => i.max_surcharge_percent },
  { key: 'min_final_fare_percent', label: 'Garantia ao motorista no fecho', unit: '%', read: i => i.min_final_fare_percent ?? DEFAULT_MIN_FINAL_FARE_PERCENT },
  { key: 'discount_driver_share_percent', label: 'Parte do desconto paga pelo motorista', unit: '%', read: i => i.discount_driver_share_percent ?? DEFAULT_DISCOUNT_DRIVER_SHARE_PERCENT },
  { key: 'utc_offset_minutes', label: 'Fuso horário', unit: 'min', read: i => i.utc_offset_minutes }
]

const BAND_NUMBER_FIELDS: {
  key: keyof Pick<RateBandInterface, 'base_fare' | 'price_per_km' | 'price_per_minute' | 'wait_time_free_minutes'>
  label: string
  unit: Unit
  isPrice: boolean
}[] = [
  { key: 'base_fare', label: 'Preço de partida', unit: 'Kz', isPrice: true },
  { key: 'price_per_km', label: 'Por km', unit: 'Kz/km', isPrice: true },
  { key: 'price_per_minute', label: 'Por minuto de espera', unit: 'Kz/min', isPrice: true },
  { key: 'wait_time_free_minutes', label: 'Espera grátis', unit: 'min', isPrice: false }
]

/* ───────────────────────────── diff ───────────────────────────── */

/** More than this, up or down, and a price asks the admin to look twice. */
export const BIG_CHANGE_PERCENT = 50

/** The change in %, or `null` when there is no base to compare with. */
export function changePercent(before: number, after: number): number | null {
  if (!Number.isFinite(before) || !Number.isFinite(after) || before <= 0) return null
  return ((after - before) / before) * 100
}

/** True above ±50 %. A change from nothing (0 → X) is not a percentage. */
export function isBigChange(percent: number | null): boolean {
  return percent !== null && Math.abs(percent) > BIG_CHANGE_PERCENT
}

export type DiffRow = {
  key: string
  label: string
  before: string
  after: string
  /** Signed change in %, only when both sides are numbers and the old one > 0. */
  percent: number | null
  /** `new` when the old value was 0 or the row did not exist. */
  kind: 'changed' | 'new' | 'removed'
  /** A price moved by more than 50 %. */
  suspicious: boolean
  /** `danger` is turning a service off. */
  tone: 'normal' | 'danger'
}

function numberRow(
  key: string,
  label: string,
  unit: Unit,
  before: number,
  after: number,
  isPrice: boolean
): DiffRow {
  const percent = changePercent(before, after)
  return {
    key,
    label,
    before: formatWithUnit(before, unit),
    after: formatWithUnit(after, unit),
    percent,
    kind: before === 0 ? 'new' : 'changed',
    suspicious: isPrice && isBigChange(percent),
    tone: 'normal'
  }
}

/**
 * The fields that differ between two inputs, with human labels and units, the
 * status first. The note is not a field of the profile, so it never appears.
 *
 * `service` is the human name ("Entrega · Mota em Luanda"), used only to say
 * what stops existing when a profile is turned off.
 */
export function buildProfileDiff(
  before: PricingProfileInput,
  after: PricingProfileInput
): DiffRow[] {
  const rows: DiffRow[] = []

  if (before.active !== after.active) {
    rows.push({
      key: 'active',
      label: 'Estado',
      before: before.active ? 'Activo' : 'Inactivo',
      after: after.active ? 'Activo' : 'Inactivo',
      percent: null,
      kind: 'changed',
      suspicious: false,
      tone: after.active ? 'normal' : 'danger'
    })
  }

  /*
   * Bands are paired by their hours first, so removing or adding one does not
   * read as "every band changed". What is left over is paired in order (an
   * hours edit), and the rest is added or removed.
   */
  const hoursKey = (b: RateBandInterface) => `${b.start_time}|${b.end_time}`
  const pairs: { was?: RateBandInterface; now?: RateBandInterface; wasIndex: number; nowIndex: number }[] = []
  const freeBefore = before.rate_bands.map((_, i) => i)
  const freeAfter: number[] = []
  after.rate_bands.forEach((now, nowIndex) => {
    const hit = freeBefore.findIndex(i => hoursKey(before.rate_bands[i]!) === hoursKey(now))
    if (hit === -1) {
      freeAfter.push(nowIndex)
      return
    }
    const wasIndex = freeBefore.splice(hit, 1)[0]!
    pairs.push({ was: before.rate_bands[wasIndex], now, wasIndex, nowIndex })
  })
  const leftover = Math.max(freeBefore.length, freeAfter.length)
  for (let k = 0; k < leftover; k++) {
    const wasIndex = freeBefore[k] ?? -1
    const nowIndex = freeAfter[k] ?? -1
    pairs.push({
      was: wasIndex === -1 ? undefined : before.rate_bands[wasIndex],
      now: nowIndex === -1 ? undefined : after.rate_bands[nowIndex],
      wasIndex,
      nowIndex
    })
  }
  for (const { was, now, wasIndex, nowIndex } of pairs) {
    if (was && !now) {
      rows.push({
        key: `band-removed-${wasIndex}`,
        label: `${bandTitle(before.rate_bands, wasIndex)} (${bandHours(was)})`,
        before: bandValues(was),
        after: 'Faixa removida',
        percent: null,
        kind: 'removed',
        suspicious: false,
        tone: 'normal'
      })
      continue
    }
    if (!was && now) {
      rows.push({
        key: `band-added-${nowIndex}`,
        label: `${bandTitle(after.rate_bands, nowIndex)} (${bandHours(now)})`,
        before: 'Faixa nova',
        after: bandValues(now),
        percent: null,
        kind: 'new',
        suspicious: false,
        tone: 'normal'
      })
      continue
    }
    if (!was || !now) continue
    const name = bandTitle(after.rate_bands, nowIndex)
    if (was.start_time !== now.start_time || was.end_time !== now.end_time) {
      rows.push({
        key: `band-${nowIndex}-hours`,
        label: `${name} · Horas`,
        before: bandHours(was),
        after: bandHours(now),
        percent: null,
        kind: 'changed',
        suspicious: false,
        tone: 'normal'
      })
    }
    for (const field of BAND_NUMBER_FIELDS) {
      if (was[field.key] !== now[field.key]) {
        rows.push(
          numberRow(
            `band-${nowIndex}-${field.key}`,
            `${name} · ${field.label}`,
            field.unit,
            was[field.key],
            now[field.key],
            field.isPrice
          )
        )
      }
    }
  }

  for (const field of PROFILE_NUMBER_FIELDS) {
    const a = field.read(before)
    const b = field.read(after)
    if (a !== b) {
      rows.push(numberRow(field.key, field.label, field.unit, a, b, !!field.isPrice))
    }
  }

  return rows
}

/** Is anything different from what is saved? The note does not count. */
export function hasProfileChanges(
  before: PricingProfileInput,
  after: PricingProfileInput
): boolean {
  return buildProfileDiff(before, after).length > 0
}

/* ───────────────────── preview and typical rides ───────────────────── */

/** The input, as the lib's profile type, to feed `simulateFare`. */
export function inputToPreviewProfile(
  input: PricingProfileInput,
  version = 0
): PricingProfileInterface {
  const { note, ...fields } = input
  void note
  return {
    ...fields,
    id: pricingProfileId(fields.region, fields.ride_type, fields.vehicle_type),
    version,
    // `buildPricingSnapshot` refuses an inactive profile; the preview shows
    // what the price WOULD be, and says so on screen.
    active: true
  } as PricingProfileInterface
}

/** A band's opening time as hour and minute, to put the simulated ride inside it. */
function bandStart(band: RateBandInterface): { hour: number; minute: number } {
  const minutes = parseClockTime(band.start_time as Parameters<typeof parseClockTime>[0])
  return { hour: Math.floor(minutes / 60), minute: minutes % 60 }
}

/**
 * One quote of `input` for a ride of `distance_km` and `wait_minutes` inside
 * band `bandIndex`: no surcharge rules, no promotion, no close adjustment.
 */
export function previewFare(
  input: PricingProfileInput,
  ride: {
    distance_km: number
    wait_minutes: number
    bandIndex: number
    /** The ride's local minute of the day; without it the band's own start is used. */
    minuteOfDay?: number
  }
): SimulationResult {
  try {
    const band = input.rate_bands[ride.bandIndex] ?? input.rate_bands[0]
    if (!band) return { ok: false, error: 'O perfil não tem faixas.' }
    // Overlapping bands: the band's start can fall inside another band, so
    // the quote is computed at the time the admin chose when there is one.
    const { hour, minute } =
      ride.minuteOfDay === undefined
        ? bandStart(band)
        : { hour: Math.floor(ride.minuteOfDay / 60), minute: ride.minuteOfDay % 60 }
    return simulateFare({
      profile: inputToPreviewProfile(input),
      rules: [],
      day_of_week: 1,
      hour,
      minute,
      weather: 'clear',
      distance_km: ride.distance_km,
      wait_minutes: ride.wait_minutes,
      discount: 0
    })
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : 'Não foi possível calcular.'
    }
  }
}

/** The band a ride "by day" / "by night" falls in: holding noon / midnight. */
export function bandIndexForPeriod(
  bands: RateBandInterface[],
  period: 'day' | 'night'
): number {
  const index = bandIndexAt(bands, period === 'day' ? NOON : MIDNIGHT)
  return index === -1 ? 0 : index
}

export type TypicalRide = {
  key: string
  label: string
  distance_km: number
  wait_minutes: number
  period: 'day' | 'night'
}

export const TYPICAL_RIDES: TypicalRide[] = [
  { key: 'short', label: '2 km, sem espera, de dia', distance_km: 2, wait_minutes: 0, period: 'day' },
  { key: 'medium', label: '5 km, 5 min de espera, de dia', distance_km: 5, wait_minutes: 5, period: 'day' },
  { key: 'long', label: '10 km, sem espera, à noite', distance_km: 10, wait_minutes: 0, period: 'night' }
]

export type RideEffect = {
  key: string
  label: string
  /** `null` when there is no saved profile, or its price could not be computed. */
  before: number | null
  after: number | null
  driverBefore: number | null
  driverAfter: number | null
  percent: number | null
  /** The total moved by more than 50 %. */
  big: boolean
}

function totals(
  input: PricingProfileInput | null,
  ride: TypicalRide
): { total: number; driver: number } | null {
  if (!input) return null
  const result = previewFare(input, {
    distance_km: ride.distance_km,
    wait_minutes: ride.wait_minutes,
    bandIndex: bandIndexForPeriod(input.rate_bands, ride.period)
  })
  return result.ok
    ? { total: result.fare.total, driver: result.fare.payouts.driver_earnings }
    : null
}

/** What three typical rides cost before and after, straight from `simulateFare`. */
export function buildRideEffects(
  before: PricingProfileInput | null,
  after: PricingProfileInput
): RideEffect[] {
  // A saved profile that is off had no price: nothing to compare with.
  const saved = before?.active === false ? null : before
  return TYPICAL_RIDES.map(ride => {
    const a = totals(saved, ride)
    const b = totals(after, ride)
    const percent = a && b ? changePercent(a.total, b.total) : null
    return {
      key: ride.key,
      label: ride.label,
      before: a?.total ?? null,
      after: b?.total ?? null,
      driverBefore: a?.driver ?? null,
      driverAfter: b?.driver ?? null,
      percent,
      big: isBigChange(percent)
    }
  })
}

/** Any typical ride (or any price in the diff) beyond ±50 %. */
export function hasBigChange(effects: RideEffect[], rows: DiffRow[]): boolean {
  return effects.some(e => e.big) || rows.some(r => r.suspicious)
}

/* ───────────────────── the lib's messages, in Portuguese ───────────────────── */

export type FieldError = {
  /** Which field the message belongs next to; `null` = no field to point at. */
  field: string | null
  message: string
}

const PERCENT_NAMES: Record<string, { label: string; field: string }> = {
  driver_percent: { label: 'Motorista', field: 'driver_percent' },
  company_percent: { label: 'Empresa', field: 'company_percent' },
  pension_fund_percent: { label: 'Fundo de pensões', field: 'pension_fund_percent' },
  insurance_percent: { label: 'Seguro', field: 'insurance_percent' },
  min_final_fare_percent: { label: 'Garantia ao motorista no fecho', field: 'min_final_fare_percent' },
  discount_driver_share_percent: { label: 'Parte do desconto paga pelo motorista', field: 'discount_driver_share_percent' }
}

const BAND_FIELD_LABELS: Record<string, string> = {
  base_fare: 'Preço de partida',
  price_per_km: 'Por km',
  price_per_minute: 'Por minuto de espera',
  wait_time_free_minutes: 'Espera grátis'
}

/** The key under which a band field's error is kept. */
export const bandFieldKey = (index: number, field: string) => `band-${index}-${field}`

/**
 * Turns one message of `validatePricingProfile` into a sentence with the
 * Portuguese name of the field, and says which field it belongs to. The
 * validation itself stays the lib's; only where and how the phrase appears
 * changes. A message nobody mapped is shown as it came, with no field.
 */
export function mapProfileError(raw: string): FieldError {
  const band = /^Faixa (\d+): (.+)$/.exec(raw)
  if (band) {
    const index = Number(band[1]) - 1
    const rest = band[2] as string
    if (rest.startsWith('horas no formato')) {
      return {
        field: bandFieldKey(index, 'hours'),
        message: `Faixa ${index + 1}: as horas escrevem-se assim, 06:30.`
      }
    }
    const numeric = /^(\w+) tem de ser um número/.exec(rest)
    if (numeric && BAND_FIELD_LABELS[numeric[1] as string]) {
      return {
        field: bandFieldKey(index, numeric[1] as string),
        message: `Faixa ${index + 1} · ${BAND_FIELD_LABELS[numeric[1] as string]}: tem de ser um número igual ou superior a 0.`
      }
    }
  }
  if (raw.startsWith('É preciso pelo menos uma faixa')) {
    return { field: 'bands', message: 'É preciso pelo menos uma faixa de preço.' }
  }
  const gap = /^As faixas não cobrem o dia inteiro \(falta (\d\d:\d\d)\)/.exec(raw)
  if (gap) {
    return {
      field: 'bands',
      message: `As faixas têm de cobrir as 24 horas: falta cobrir as ${gap[1]}.`
    }
  }
  const overlap = /^Faixas sobrepostas às (\d\d:\d\d)/.exec(raw)
  if (overlap) {
    return {
      field: 'bands',
      message: `Duas faixas cobrem as ${overlap[1]}: não se podem sobrepor.`
    }
  }
  const range = /^(\w+) tem de estar entre 0 e 100/.exec(raw)
  if (range && PERCENT_NAMES[range[1] as string]) {
    const named = PERCENT_NAMES[range[1] as string] as { label: string; field: string }
    return {
      field: named.field,
      message: `${named.label}: tem de estar entre 0${NBSP}% e 100${NBSP}%.`
    }
  }
  if (raw.startsWith('Os payouts têm de somar')) {
    return {
      field: 'payouts',
      message: `Motorista, empresa e fundo de pensões têm de somar 100${NBSP}%.`
    }
  }
  if (raw.startsWith('min_fare tem de ser')) {
    return { field: 'min_fare', message: 'Mínimo por corrida: tem de ser 0 Kz ou mais.' }
  }
  if (raw.startsWith('max_surcharge_percent tem de ser')) {
    return {
      field: 'max_surcharge_percent',
      message: 'Tecto dos acréscimos: tem de ser 0 % ou mais.'
    }
  }
  if (
    raw.startsWith('Tipo de corrida desconhecido') ||
    raw.startsWith('Tipo de veículo desconhecido') ||
    raw.startsWith('Combinação inválida')
  ) {
    return {
      field: 'service',
      message: 'Esta combinação de corrida e veículo não existe.'
    }
  }
  if (raw.startsWith('O id tem de ser')) {
    return {
      field: 'service',
      message: 'O serviço escolhido não corresponde ao perfil.'
    }
  }
  return { field: null, message: raw }
}
