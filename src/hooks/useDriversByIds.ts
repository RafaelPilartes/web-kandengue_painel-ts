import { useEntitiesByIds } from './useEntitiesByIds'

/**
 * Drivers by id, for lists that only keep the `user_id` (the top-up queue
 * documents had no name, which is why the queue used to show the wallet id).
 */
export function useDriversByIds(ids: (string | undefined)[]) {
  const { byId, isLoading } = useEntitiesByIds('drivers', ids)
  return { driversById: byId, isLoadingDrivers: isLoading }
}
