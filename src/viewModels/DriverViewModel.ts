// viewModels/DriverViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useCursorList } from '@/hooks/useCursorList'
import { SEARCH_MIN_LENGTH } from '@rafaelpilartes/kandengue-shared/functions'
import type { SettableDriverStatus } from '@/core/interfaces/IAdminDriverRepository'
import { driverUseCase } from '@/domain/usecases/driverUseCase'
import { documentUseCase } from '@/domain/usecases/documentUseCase'
import { vehicleUseCase } from '@/domain/usecases/vehicleUseCase'
import type { DocumentEntity } from '@/core/entities/Document'
import type { VehicleEntity } from '@/core/entities/Vehicle'
import { DriverEntity } from '@/core/entities/Driver'
import type { FieldPath } from '@/core/interfaces/IBaseRepository'
import { firebaseCollections } from '@/constants/firebaseCollections'
import { useEffect, useState } from 'react'
import { withAudit } from '@/observability/audit'
import type { RideType } from '@/types/enum'

/**
 * Mutations, fetchers and helpers of drivers — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useDriversActions() {
  const queryClient = useQueryClient()

  /** Criar motorista */
  const createDriver = useMutation({
    mutationFn: (driver: Omit<DriverEntity, 'id'>) =>
      withAudit(() => driverUseCase.executeCreate(driver), {
        action: 'create',
        module: 'drivers',
        description: `Criou motorista: ${driver.name} (${driver.phone})`,
        target_type: 'driver',
        target_label: driver.name,
        new_data: driver
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /** Atualizar motorista */
  const updateDriver = useMutation({
    mutationFn: async ({
      id,
      driver
    }: {
      id: string
      driver: Partial<DriverEntity>
    }) => {
      const previous_data = await driverUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => driverUseCase.executeUpdate(id, driver), {
        action: 'update',
        module: 'drivers',
        description: `Atualizou os dados do motorista - ID: ${id}`,
        target_id: id,
        target_type: 'driver',
        previous_data: previous_data || undefined,
        new_data: driver
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /**
   * The approved services, **through the API** (3.7).
   *
   * ⚠️ **No `withAudit`, and that is deliberate.** These two routes write
   * their own line in `auditLogs`, on the server and inside the transaction —
   * including **what the admin confirmed by hand**, which the panel has no way
   * to record. Wrapping them in `withAudit` from here gave **two** entries for
   * the same decision, and the second one knew less than the first.
   */
  const addDriverService = useMutation({
    mutationFn: ({
      driverId,
      service,
      confirmations
    }: {
      driverId: string
      service: RideType
      confirmations?: string[]
    }) => driverUseCase.executeAddService(driverId, service, confirmations ?? []),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /**
   * The status goes through the API (3.10c), not through `updateDriver`.
   *
   * ⚠️ **Without `withAudit`**, like the two service mutations above and for
   * the same reason: the API writes to `auditLogs` inside its own
   * transaction, with what was missing. Wrapping it here gave two entries for
   * one decision, and the second knew less than the first.
   */
  const setDriverStatus = useMutation({
    mutationFn: ({
      driverId,
      status
    }: {
      driverId: string
      status: SettableDriverStatus
    }) => driverUseCase.executeSetStatus(driverId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  const removeDriverService = useMutation({
    mutationFn: ({
      driverId,
      service
    }: {
      driverId: string
      service: RideType
    }) => driverUseCase.executeRemoveService(driverId, service),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /** Deletar motorista */
  const deleteDriver = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await driverUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => driverUseCase.executeDelete(id), {
        action: 'delete',
        module: 'drivers',
        description: `Excluiu o motorista - ID: ${id}`,
        target_id: id,
        target_type: 'driver',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /** Soft delete motorista (Firestore: status=deleted + Auth: removeUser) */
  const softDeleteDriver = useMutation({
    mutationFn: async ({
      id,
      firebaseUid
    }: {
      id: string
      firebaseUid?: string
    }) => {
      const previous_data = await driverUseCase.executeGetById(id).catch(() => null)
      return withAudit(() => driverUseCase.executeSoftDelete(id, firebaseUid), {
        action: 'delete',
        module: 'drivers',
        description: `Soft-deletou motorista - ID: ${id}`,
        target_id: id,
        target_type: 'driver',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [firebaseCollections.drivers.root]
      })
    }
  })

  /** Buscar motorista único (on-demand) */
  const fetchDriverById = async (id: string) => {
    try {
      return await driverUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar motorista:', err)
      return null
    }
  }

  /** Buscar driver por field */
  const fetchOneDriverByField = async (
    field: FieldPath<DriverEntity>,
    value: string
  ) => {
    try {
      return await driverUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar motorista por campo:', err)
      return null
    }
  }

  return {

    fetchOneDriverByField,

    createDriver,
    updateDriver,
    addDriverService,
    removeDriverService,
    setDriverStatus,
    deleteDriver,
    softDeleteDriver,
    fetchDriverById
  }
}

/**
 * True number of online drivers, for the "showing X of Y" caption of the
 * fleet map (the live listener is capped). Refreshed every 60 s.
 */
export function useOnlineDriverCount() {
  return useQuery({
    queryKey: [firebaseCollections.drivers.root, 'count', 'online'],
    queryFn: () => driverUseCase.executeCount({ filters: { is_online: true } }),
    staleTime: 30_000,
    refetchInterval: 60_000
  })
}

export function useDriversOnlineRealtime() {
  const [drivers, setDrivers] = useState<DriverEntity[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    setIsLoading(true)
    const unsubscribe = driverUseCase.executeListenOnlineDrivers(
      data => {
        setDrivers(data)
        setIsLoading(false)
      },
      err => {
        console.error('Erro no listener de motoristas online:', err)
        setIsLoading(false)
      }
    )

    return () => unsubscribe()
  }, [])

  return { drivers, isLoading }
}

const DRIVERS_PAGE_SIZE = 20

/**
 * One cursor page of drivers, newest first. The list and the xlsx export share it,
 * so the exported file follows exactly the filters the screen shows.
 */
export function fetchDriversPage({
  filters,
  orderBy = 'created_at',
  limit = DRIVERS_PAGE_SIZE,
  after
}: {
  filters?: Partial<DriverEntity>
  orderBy?: keyof DriverEntity
  limit?: number
  after?: string
}) {
  return driverUseCase.executeGetPage({
    filters,
    orderBy,
    orderDirection: 'desc',
    limit,
    after
  })
}

/**
 * Cursor-paginated list of drivers, newest first. `searchTerm` is the debounced
 * term: while a search is active the list is not read (the search hook is).
 */
export function useDriversList({
  filters,
  searchTerm = '',
  orderBy = 'created_at',
  enabled = true
}: {
  filters?: Partial<DriverEntity>
  searchTerm?: string
  orderBy?: keyof DriverEntity
  enabled?: boolean
} = {}) {
  const searching = searchTerm.trim().length >= SEARCH_MIN_LENGTH
  return useCursorList<DriverEntity>({
    queryKey: [firebaseCollections.drivers.root, 'list', filters, orderBy],
    fetchPage: after => fetchDriversPage({ filters, orderBy, after }),
    enabled: enabled && !searching
  })
}

/**
 * Drivers that are not deleted: all minus the deleted. Not `status !=
 * 'deleted'`, which would drop the documents that have no `status` field.
 */
export function useActiveDriverCount() {
  return useQuery({
    queryKey: [firebaseCollections.drivers.root, 'count', 'not-deleted'],
    queryFn: async () => {
      const [all, deleted] = await Promise.all([
        driverUseCase.executeCount(),
        driverUseCase.executeCount({ filters: { status: 'deleted' } })
      ])
      return all - deleted
    },
    staleTime: 1000 * 60
  })
}

/** Total of drivers matching the equality filters (one aggregate read). */
export function useDriverCount(filters?: Partial<DriverEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.drivers.root, 'count', filters],
    queryFn: () => driverUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}

/**
 * Top 10 matches by exact id or prefix of name/phone/email. The caller passes
 * the debounced term. Limitation: matching is by prefix, so a term that is the
 * start of the first name (or of the phone/email) finds it, a later word does not.
 */
export function useDriverSearch(term: string, filters?: Partial<DriverEntity>) {
  return useQuery({
    queryKey: [firebaseCollections.drivers.root, 'search', term, filters],
    queryFn: () => driverUseCase.executeSearch(term, { filters, limit: 10 }),
    enabled: term.trim().length >= SEARCH_MIN_LENGTH,
    staleTime: 30_000
  })
}

/**
 * The driver page's "vehicles" and "pending documents" cards. Server counts
 * with the same filters as the (capped) full read the header facts come from:
 * a `.length` over that read would stop at its cap.
 */
export function useDriverHeaderCounts(driverId: string | undefined) {
  const vehicles = useQuery({
    queryKey: [firebaseCollections.vehicles.root, 'count', 'driver', driverId],
    queryFn: () =>
      vehicleUseCase.executeCount({
        filters: { user_id: driverId } as Partial<VehicleEntity>
      }),
    enabled: !!driverId,
    staleTime: 1000 * 30
  })
  const pendingDocuments = useQuery({
    queryKey: [
      firebaseCollections.documents.root,
      'count',
      'driver-pending',
      driverId
    ],
    queryFn: () =>
      documentUseCase.executeCount({
        filters: {
          'user.id': driverId,
          status: 'pending'
        } as unknown as Partial<DocumentEntity>
      }),
    enabled: !!driverId,
    staleTime: 1000 * 30
  })
  return { vehicles, pendingDocuments }
}
