import type { RideStatusType } from '@rafaelpilartes/kandengue-shared/enums'

/** Every ride status, in lifecycle order. */
export const RIDE_STATUSES: readonly RideStatusType[] = [
  'idle',
  'pending',
  'driver_on_the_way',
  'arrived_pickup',
  'picked_up',
  'arrived_dropoff',
  'completed',
  'canceled'
]

/**
 * Statuses of a ride that has a driver and is still under way. One list for
 * the Home count and the Home list, so the two cannot drift apart.
 */
export const ACTIVE_RIDE_STATUSES: readonly RideStatusType[] = [
  'driver_on_the_way',
  'arrived_pickup',
  'picked_up',
  'arrived_dropoff'
]
