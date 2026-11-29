import type { FirestoreDataConverter } from 'firebase/firestore'
import {
  RIDE_TYPES,
  VEHICLE_TYPES,
  type RideStatusType,
  type RideType,
  type VehicleType
} from '@rafaelpilartes/kandengue-shared/enums'
import { RIDE_STATUSES } from '@/constants/rideStatus'
import { toDate } from '@/helpers/firestore'

/** Scalar counters and money totals of one Luanda day. */
export const DAILY_NUMERIC_FIELDS = [
  'rides_created',
  'rides_completed',
  'rides_canceled',
  'fare_total',
  'gross_amount_total',
  'company_earnings',
  'driver_earnings',
  'pension_fund',
  'insurance_fee',
  'discount_total',
  'distance_km_total',
  'base_fare_total',
  'distance_cost_total',
  'wait_cost_total',
  'commission_debited',
  'commission_credited',
  'refunds_count',
  'refunds_total',
  'topups_count',
  'topups_total',
  'users_new',
  'drivers_new'
] as const

export type DailyNumericField = (typeof DAILY_NUMERIC_FIELDS)[number]

/** Breakdown maps of one day, with the keys each one is made of. */
export const DAILY_MAP_KEYS = {
  rides_created_by_status: RIDE_STATUSES,
  rides_completed_by_vehicle: VEHICLE_TYPES,
  fare_total_by_vehicle: VEHICLE_TYPES,
  rides_completed_by_type: RIDE_TYPES,
  fare_total_by_type: RIDE_TYPES
} as const

export type DailyMapField = keyof typeof DAILY_MAP_KEYS

export interface DailyTopDriver {
  driver_id: string
  completed: number
  fare_total: number
  company_earnings: number
  driver_earnings: number
}

export interface MetricsDailyEntity {
  /** The Luanda day, 'YYYY-MM-DD' — also the document id. */
  id: string
  day: string
  tz: string
  computed_at: Date | null
  schema_version: number
  /** A placeholder waiting to be recomputed. */
  stale: boolean
  /** The day is closed: it will not change any more. */
  final: boolean
  rides_created_by_status: Record<RideStatusType, number>
  rides_completed_by_vehicle: Record<VehicleType, number>
  fare_total_by_vehicle: Record<VehicleType, number>
  rides_completed_by_type: Record<RideType, number>
  fare_total_by_type: Record<RideType, number>
  top_drivers: DailyTopDriver[]
}

export type MetricsDailyDoc = MetricsDailyEntity & Record<DailyNumericField, number>

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object'

const num = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0

function normaliseMap<K extends string>(
  keys: readonly K[],
  raw: unknown
): Record<K, number> {
  const source = (raw && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >
  return Object.fromEntries(keys.map(k => [k, num(source[k])])) as Record<
    K,
    number
  >
}

/**
 * Turns whatever is stored for a day into a complete entity. A day can exist
 * as a placeholder (`{ stale, stale_marked_at }`) until it is recomputed, so
 * every missing number is 0 and every missing map is a map of zeros.
 */
export function normaliseMetricsDaily(
  id: string,
  raw: Record<string, unknown>
): MetricsDailyDoc {
  const numerics = Object.fromEntries(
    DAILY_NUMERIC_FIELDS.map(f => [f, num(raw[f])])
  ) as Record<DailyNumericField, number>

  const topRaw = Array.isArray(raw.top_drivers) ? raw.top_drivers : []
  const top_drivers = topRaw
    .filter(
      (t): t is Record<string, unknown> =>
        isRecord(t) && typeof t.driver_id === 'string'
    )
    .map(t => ({
      driver_id: t.driver_id as string,
      completed: num(t.completed),
      fare_total: num(t.fare_total),
      company_earnings: num(t.company_earnings),
      driver_earnings: num(t.driver_earnings)
    }))

  return {
    ...numerics,
    id,
    day: typeof raw.day === 'string' ? raw.day : id,
    tz: typeof raw.tz === 'string' ? raw.tz : 'Africa/Luanda',
    computed_at: toDate(raw.computed_at as Parameters<typeof toDate>[0]),
    schema_version: num(raw.schema_version),
    stale: raw.stale === true,
    final: raw.final === true,
    rides_created_by_status: normaliseMap(
      DAILY_MAP_KEYS.rides_created_by_status,
      raw.rides_created_by_status
    ),
    rides_completed_by_vehicle: normaliseMap(
      DAILY_MAP_KEYS.rides_completed_by_vehicle,
      raw.rides_completed_by_vehicle
    ),
    fare_total_by_vehicle: normaliseMap(
      DAILY_MAP_KEYS.fare_total_by_vehicle,
      raw.fare_total_by_vehicle
    ),
    rides_completed_by_type: normaliseMap(
      DAILY_MAP_KEYS.rides_completed_by_type,
      raw.rides_completed_by_type
    ),
    fare_total_by_type: normaliseMap(
      DAILY_MAP_KEYS.fare_total_by_type,
      raw.fare_total_by_type
    ),
    top_drivers
  }
}

/** Read-only collection: `toFirestore` is never reached, kept for the contract. */
export const metricsDailyConverter: FirestoreDataConverter<MetricsDailyDoc> = {
  toFirestore(entity) {
    return { ...entity }
  },
  fromFirestore(snapshot, options) {
    return normaliseMetricsDaily(
      snapshot.id,
      snapshot.data(options) as Record<string, unknown>
    )
  }
}
