// viewModels/RideViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import { rideUseCase } from '@/domain/usecases/rideUseCase'
import { RideEntity } from '@/core/entities/Ride'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useEffect, useRef } from 'react'
import { withAudit } from '@/observability/audit'
import { ACTIVE_RIDE_STATUSES } from '@/constants/rideStatus'
import { rangeKey, type DateRange } from '@/utils/dateRange'
import { ridePersonFilter } from '@/utils/personFilter'

/**
 * Mutations, fetchers and helpers of rides — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useRidesActions() {
  const queryClient = useQueryClient()

  /** Buscar lista de corridas por field */
  const fetchAllRidesByField = async (
    field: FieldPath<RideEntity>,
    value: any,
    limit?: number
  ) => {
    try {
      return await rideUseCase.executeGetAllByField(field, value, limit)
    } catch (err) {
      console.error('Erro ao buscar corridas por campo:', err)
      return null
    }
  }

  /** Criar corrida */
  const createRide = useMutation({
    mutationFn: (ride: Omit<RideEntity, 'id'>) =>
      withAudit(() => rideUseCase.executeCreate(ride), {
        action: 'create',
        module: 'rides',
        description: `Criou nova corrida: ${ride.pickup?.description ?? 'N/A'} para ${ride.dropoff?.description ?? 'N/A'}`,
        target_type: 'ride',
        new_data: ride
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.rides.root]
      })
    }
  })

  /** Atualizar corrida */
  const updateRide = useMutation({
    mutationFn: async ({
      id,
      ride
    }: {
      id: string
      ride: Partial<RideEntity>
    }) => {
      const previous_data = await rideUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => rideUseCase.executeUpdate(id, ride), {
        action: 'update',
        module: 'rides',
        description: `Atualizou os dados da corrida - ID: ${id}`,
        target_id: id,
        target_type: 'ride',
        previous_data: previous_data || undefined,
        new_data: ride
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.rides.root]
      })
    }
  })

  /** Deletar corrida */
  const deleteRide = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await rideUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => rideUseCase.executeDelete(id), {
        action: 'delete',
        module: 'rides',
        description: `Excluiu corrida - ID: ${id}`,
        target_id: id,
        target_type: 'ride',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.rides.root]
      })
    }
  })

  /** Buscar corrida único (on-demand) */
  const fetchRideById = async (id: string) => {
    try {
      return await rideUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar corrida:', err)
      return null
    }
  }

  /** Buscar ride por field */
  const fetchOneRideByField = async (
    field: FieldPath<RideEntity>,
    value: string
  ) => {
    try {
      return await rideUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar corrida por campo:', err)
      return null
    }
  }

  /** 🔹 Escutar corrida específico em tempo real */
  const rideListenerRef = useRef<null | (() => void)>(null)
  const listenRideRealtime = (
    id: string,
    onUpdate: (d: RideEntity) => void
  ) => {
    if (rideListenerRef.current) {
      rideListenerRef.current() // remove anterior
    }
    const unsubscribe = rideUseCase.executeListenRideRealtime(id, onUpdate, err =>
      console.error('Erro listener corrida:', err)
    )
    rideListenerRef.current = unsubscribe
  }

  /** 🔹 Escutar corrida pelo campo em tempo real */
  const fieldListenerRef = useRef<null | (() => void)>(null)
  const listenByField = (
    field: FieldPath<RideEntity>,
    value: string,
    onUpdate: (d: RideEntity) => void
  ) => {
    if (fieldListenerRef.current) {
      fieldListenerRef.current() // remove anterior
    }
    const unsubscribe = rideUseCase.executeListenByField(field, value, onUpdate, err =>
      console.error('Erro listener corrida:', err)
    )
    fieldListenerRef.current = unsubscribe
  }

  // 🔹 Escutar corridas em tempo real
  const allListenerRef = useRef<null | (() => void)>(null)
  const listenAllByField = (
    field: FieldPath<RideEntity>,
    value: any,
    onUpdate: (rides: RideEntity[]) => void,
    options?: {
      limit?: number
      orderBy?: keyof RideEntity
      orderDirection?: 'asc' | 'desc'
    }
  ) => {
    if (allListenerRef.current) {
      allListenerRef.current() // remove anterior
    }
    const unsubscribe = rideUseCase.executeListenAllByField(
      field,
      value,
      onUpdate,
      err => console.error('Erro listener motorista:', err),
      options
    )
    allListenerRef.current = unsubscribe
  }

  // 🔹 Escutar corridas em tempo real
  const listenAll = (
    onUpdate: (rides: RideEntity[]) => void,
    options?: {
      filters?: Partial<RideEntity>
      limit?: number
      orderBy?: keyof RideEntity
      orderDirection?: 'asc' | 'desc'
    }
  ) => {
    if (allListenerRef.current) {
      allListenerRef.current() // remove anterior
    }
    const unsubscribe = rideUseCase.executeListenAll(
      onUpdate,
      err => console.error('Erro listener motorista:', err),
      options
    )
    allListenerRef.current = unsubscribe
  }

  useEffect(() => {
    return () => {
      if (rideListenerRef.current) rideListenerRef.current()
      if (fieldListenerRef.current) fieldListenerRef.current()
      if (allListenerRef.current) allListenerRef.current()
    }
  }, [])

  /**
   * Marca a tarifa como revista, pela API. **Não altera a tarifa.** Sem
   * `withAudit`: a API escreve em `auditLogs` dentro da própria transacção.
   */
  const markFareReviewed = useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      rideUseCase.executeMarkFareReviewed(id, note),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.rides.root]
      })
    }
  })

  return {
    markFareReviewed,

    fetchAllRidesByField,
    fetchOneRideByField,

    createRide,
    updateRide,
    deleteRide,
    fetchRideById,

    // REALTIME
    listenRideRealtime,
    listenByField,
    listenAllByField,
    listenAll
  }
}

const RIDES_PAGE_SIZE = 20

/** Cursor-paginated list of rides, newest first, by equality filters and range. */
export function useRidesList({
  filters,
  range,
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<RideEntity>
  range?: DateRange
  orderBy?: keyof RideEntity
  enabled?: boolean
} = {}) {
  return useCursorList<RideEntity>({
    queryKey: [
      firebaseCollections.rides.root,
      'list',
      filters,
      orderBy,
      rangeKey(range)
    ],
    fetchPage: after =>
      rideUseCase.executeGetPage({
        filters,
        range,
        orderBy,
        orderDirection: 'desc',
        limit: RIDES_PAGE_SIZE,
        after
      }),
    enabled
  })
}

/** Total of rides matching the equality filters and range (one aggregate read). */
export function useRidesCount(
  filters?: Partial<RideEntity>,
  range?: DateRange,
  enabled = true
) {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'count', filters, rangeKey(range)],
    queryFn: () => rideUseCase.executeCount({ filters, range }),
    staleTime: 1000 * 60,
    enabled
  })
}

/**
 * Ride search is by exact id only: rides no longer store the people's emails,
 * so there is nothing to prefix-match on. Resolves to the one ride, or none.
 */
export function useRideIdSearch(term: string) {
  const id = term.trim()
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'byId', id],
    queryFn: async () => {
      const ride = await rideUseCase.executeGetById(id)
      return ride ? [ride] : []
    },
    enabled: id.length >= SEARCH_MIN_LENGTH && !id.includes('/'),
    staleTime: 30_000
  })
}

/** Rides of one person (driver or passenger), as a filter the DAO understands. */
export function personRidesFilter(
  entity: 'drivers' | 'users',
  id: string,
  status?: RideEntity['status']
): Partial<RideEntity> {
  return { ...ridePersonFilter<RideEntity>({ entity, id }), ...(status && { status }) }
}

/** A driver's completed rides and what they earned: one aggregate read. */
export function useDriverRideTotals(driverId: string | undefined) {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'aggregate', 'driver', driverId],
    queryFn: () =>
      rideUseCase.executeAggregate(
        { filters: personRidesFilter('drivers', driverId!, 'completed') },
        {
          n: { op: 'count' },
          driver: { op: 'sum', field: 'fare.payouts.driver_earnings' }
        }
      ),
    enabled: !!driverId,
    staleTime: 60_000
  })
}

/** A passenger's completed rides and what they spent: one aggregate read. */
export function usePassengerRideTotals(userId: string | undefined) {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'aggregate', 'passenger', userId],
    queryFn: () =>
      rideUseCase.executeAggregate(
        { filters: personRidesFilter('users', userId!, 'completed') },
        {
          n: { op: 'count' },
          spent: { op: 'sum', field: 'fare.total' }
        }
      ),
    enabled: !!userId,
    staleTime: 60_000
  })
}

const ACTIVE_RIDES_ANY_OF = {
  field: 'status',
  values: ACTIVE_RIDE_STATUSES
} as const

/** Rides under way right now (one count read). */
export function useActiveRidesCount() {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'count', 'active'],
    queryFn: () => rideUseCase.executeCount({ anyOf: ACTIVE_RIDES_ANY_OF }),
    staleTime: 60_000
  })
}

/** How many completed rides there are and what they earned the company. */
export function useCompletedRidesSummary() {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'aggregate', 'completed'],
    queryFn: () =>
      rideUseCase.executeAggregate(
        { filters: { status: 'completed' } },
        {
          n: { op: 'count' },
          revenue: { op: 'sum', field: 'fare.payouts.company_earnings' }
        }
      ),
    staleTime: 60_000
  })
}

const ACTIVE_RIDES_LIST_LIMIT = 50

/** The rides under way, capped; the total is `useActiveRidesCount`. */
export function useActiveRides() {
  return useQuery({
    queryKey: [firebaseCollections.rides.root, 'active-list'],
    queryFn: async () =>
      (
        await rideUseCase.executeGetPage({
          anyOf: ACTIVE_RIDES_ANY_OF,
          limit: ACTIVE_RIDES_LIST_LIMIT
        })
      ).data,
    staleTime: 60_000
  })
}

const PICKUPS_LIMIT = 500

/**
 * The latest pickups created in `[gte, lt)`, newest first and capped at 500.
 * A capped one-shot read for a map, not a list: there is no "load more".
 */
export function useRidePickups(range: { gte: Date; lt: Date }) {
  return useQuery({
    queryKey: [
      firebaseCollections.rides.root,
      'pickups',
      range.gte.getTime(),
      range.lt.getTime()
    ],
    queryFn: async () =>
      (
        await rideUseCase.executeGetPage({
          range: { field: 'created_at', ...range },
          orderBy: 'created_at',
          orderDirection: 'desc',
          limit: PICKUPS_LIMIT
        })
      ).data,
    staleTime: 60_000
  })
}
