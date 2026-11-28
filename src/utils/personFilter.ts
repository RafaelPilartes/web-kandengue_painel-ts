import type { PickedEntity } from '@/components/selects/EntitySearchSelect'

/**
 * Equality filter for "rides of this person": the passenger is `user.id` and
 * the driver is `driver.id`. The dotted key goes straight to Firestore's
 * `where`, but the list filters are typed as `Partial<Entity>`, hence the cast.
 */
export function ridePersonFilter<T>(
  person: Pick<PickedEntity, 'id' | 'entity'> | null
): Partial<T> {
  if (!person) return {}
  const key = person.entity === 'drivers' ? 'driver.id' : 'user.id'
  return { [key]: person.id } as Partial<T>
}
