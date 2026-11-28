import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'
import { driverUseCase } from '@/domain/usecases/driverUseCase'
import { userUseCase } from '@/domain/usecases/userUseCase'
import { adminUseCase } from '@/domain/usecases/adminUseCase'
import type { DriverEntity } from '@/core/entities/Driver'
import type { UserEntity } from '@/core/entities/User'
import type { AdminEntity } from '@/core/entities/Admin'

export type EntityCollection = 'users' | 'drivers' | 'admins'

interface EntityByCollection {
  users: UserEntity
  drivers: DriverEntity
  admins: AdminEntity
}

const fetchers: {
  [K in EntityCollection]: (id: string) => Promise<EntityByCollection[K] | null>
} = {
  users: id => userUseCase.executeGetById(id),
  drivers: id => driverUseCase.executeGetById(id),
  admins: id => adminUseCase.executeGetById(id)
}

/**
 * Resolves documents by id, one cached query per id (shared between screens
 * and stable across pages). Firestore `in` is capped at 30 values and lists
 * allow 100 rows per page, so a single `in` read would break on wide pages.
 */
export function useEntitiesByIds<C extends EntityCollection>(
  collection: C,
  ids: (string | undefined)[]
) {
  // Sorted, deduped and without blanks so the key does not change just because
  // the page order did. The `join` is what makes the dependency stable: the
  // array arrives new on every render.
  const key = [...new Set(ids.filter((id): id is string => !!id))]
    .sort()
    .join(',')

  const uniqueIds = useMemo(() => (key ? key.split(',') : []), [key])

  return useQueries({
    queries: uniqueIds.map(id => ({
      queryKey: [collection, 'by-id', id],
      queryFn: () => fetchers[collection](id),
      // Names and phones do not change during a review session.
      staleTime: 1000 * 60 * 5
    })),
    combine: results => {
      const byId = new Map<string, EntityByCollection[C]>()
      results.forEach((result, index) => {
        if (result.data) {
          byId.set(uniqueIds[index], result.data as EntityByCollection[C])
        }
      })
      return { byId, isLoading: results.some(result => result.isLoading) }
    }
  })
}
