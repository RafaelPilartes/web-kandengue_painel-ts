// viewModels/VehicleViewModel.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { vehicleUseCase } from '@/domain/usecases/vehicleUseCase'
import type { VehicleEntity } from '@/core/entities/Vehicle'
import { useCursorList } from '@/hooks/useCursorList'
import { withAudit } from '@/observability/audit'

type NewVehicle = Omit<VehicleEntity, 'id' | 'created_at' | 'updated_at'>

const VEHICLES_PAGE_SIZE = 20

/** Query-key factory — invalidações precisas em vez de arrasar a raiz. */
export const VEHICLE_KEYS = {
  all: ['vehicles'] as const,
  lists: () => [...VEHICLE_KEYS.all, 'list'] as const,
  list: (options: unknown) => [...VEHICLE_KEYS.lists(), { options }] as const,
  details: () => [...VEHICLE_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...VEHICLE_KEYS.details(), id] as const
}

/**
 * Mutations, fetchers and helpers of vehicles — no list query, so a caller
 * that only acts does not fire a list read.
 */
export function useVehiclesActions() {
  const queryClient = useQueryClient()

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: VEHICLE_KEYS.all })

  const fetchAllVehiclesByField = async (
    field: string,
    value: any,
    limitValue?: number
  ) => {
    try {
      // Default limit is the engine's 50: the callers read one driver's
      // vehicles (`user_id`), never close to that.
      return await vehicleUseCase.executeGetAllByField(
        field as keyof VehicleEntity,
        value,
        limitValue ? { limit: limitValue } : undefined
      )
    } catch (err) {
      console.error('Erro ao buscar veículos por campo:', err)
      return null
    }
  }

  const createVehicle = useMutation({
    mutationFn: (vehicle: NewVehicle) =>
      withAudit(() => vehicleUseCase.executeCreate(vehicle), {
        action: 'create',
        module: 'vehicles',
        description: `Criou novo veículo: ${vehicle.plate}`,
        target_type: 'vehicle',
        target_label: vehicle.plate,
        new_data: vehicle
      }),
    onSuccess: invalidate
  })

  const updateVehicle = useMutation({
    mutationFn: async ({
      id,
      vehicle
    }: {
      id: string
      vehicle: Partial<VehicleEntity>
    }) => {
      const previous_data = await vehicleUseCase
        .executeGetById(id)
        .catch(() => null)

      return withAudit(() => vehicleUseCase.executeUpdate(id, vehicle), {
        action: 'update',
        module: 'vehicles',
        description: `Atualizou veículo - ID: ${id}`,
        target_id: id,
        target_type: 'vehicle',
        previous_data: previous_data || undefined,
        new_data: vehicle
      })
    },
    onSuccess: invalidate
  })

  const deleteVehicle = useMutation({
    mutationFn: async (id: string) => {
      const previous_data = await vehicleUseCase
        .executeGetById(id)
        .catch(() => null)

      return withAudit(() => vehicleUseCase.executeDelete(id), {
        action: 'delete',
        module: 'vehicles',
        description: `Excluiu veículo - ID: ${id}`,
        target_id: id,
        target_type: 'vehicle',
        previous_data: previous_data || undefined,
        severity: 'critical'
      })
    },
    onSuccess: invalidate
  })

  const fetchVehicleById = async (id: string) => {
    try {
      return await vehicleUseCase.executeGetById(id)
    } catch (err) {
      console.error('Erro ao buscar veículo:', err)
      return null
    }
  }

  const fetchOneVehicleByField = async (
    field: keyof VehicleEntity,
    value: string
  ) => {
    try {
      return await vehicleUseCase.executeGetOneByField(field, value)
    } catch (err) {
      console.error('Erro ao buscar veículo por campo:', err)
      return null
    }
  }

  /**
   * Valida ou recusa no servidor. Sem `withAudit`: a API escreve em
   * `auditLogs` dentro da própria transacção, e esse registo não pode
   * existir sem a mudança de estado.
   */
  const reviewVehicle = useMutation({
    mutationFn: ({
      id,
      decision,
      reason
    }: {
      id: string
      decision: 'validated' | 'rejected'
      reason?: string
    }) => vehicleUseCase.executeReviewVehicle(id, decision, reason),
    onSuccess: invalidate
  })

  return {

    fetchAllVehiclesByField,
    fetchOneVehicleByField,

    createVehicle,
    updateVehicle,
    deleteVehicle,
    reviewVehicle,
    fetchVehicleById
  }
}

/**
 * Cursor-paginated vehicles, newest first. With a status filter the query
 * uses the (status, created_at desc) index.
 */
export function useVehiclesList(status?: VehicleEntity['status']) {
  const filters = status ? ({ status } as Partial<VehicleEntity>) : undefined
  return useCursorList<VehicleEntity>({
    queryKey: VEHICLE_KEYS.list({ filters }),
    fetchPage: after =>
      vehicleUseCase.executeGetPage({
        filters,
        orderDirection: 'desc',
        limit: VEHICLES_PAGE_SIZE,
        after
      })
  })
}

/** Total of vehicles for the status filter (one aggregate read). */
export function useVehiclesCount(status?: VehicleEntity['status']) {
  const filters = status ? ({ status } as Partial<VehicleEntity>) : undefined
  return useQuery({
    queryKey: [...VEHICLE_KEYS.all, 'count', { filters }],
    queryFn: () => vehicleUseCase.executeCount({ filters }),
    staleTime: 1000 * 60
  })
}
