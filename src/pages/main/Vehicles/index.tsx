import { useState } from 'react'
import { Car } from 'lucide-react'

// Components
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FilterBar } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { ReviewCard, ReviewGrid } from '@/components/review/ReviewCard'
import { StatusBadge } from '@/components/ui/status-badge'
import { showToast } from '@/utils/toasts'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'

// Dados
import {
  useVehiclesActions,
  useVehiclesCount,
  useVehiclesList
} from '@/viewModels/VehicleViewModel'
import { ListFooter } from '@/components/ListFooter'
import { useDriversByIds } from '@/hooks/useDriversByIds'
import { useDocumentsByVehicleIds } from '@/hooks/useDocumentsByVehicleIds'
import type { VehicleEntity } from '@/core/entities/Vehicle'
import type { VehicleStatusEnumType } from '@/types/enum'
import { VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { useAccess } from '@/hooks/useAccess'
import { VehicleReviewDrawer, formatReviewDate } from './VehicleReviewDrawer'

/**
 * A fila de viaturas por validar.
 *
 * Existia só como duas entradas de menu no detalhe de um motorista, o que
 * obrigava a saber de antemão quem tinha submetido o quê. E validar escrevia
 * `status` directamente no Firestore, sem motivo e sem registo — agora é a
 * API (`POST /api/v1/admin/vehicles/:id/review`), e as regras negam `status`
 * ao cliente, admin incluído.
 */
export function VehiclesPage() {
  // A fila é a das viaturas por decidir; ver as outras é um clique.
  const [status, setStatus] = useState<VehicleStatusEnumType | undefined>(
    'under_analysis'
  )

  const [openId, setOpenId] = useState<string>()
  const { can } = useAccess()
  const { reviewVehicle } = useVehiclesActions()
  const list = useVehiclesList(status)
  const { data: count } = useVehiclesCount(status)
  const queue = list.items
  const loading = list.isLoading

  const { driversById } = useDriversByIds(queue.map(v => v.user_id))
  const { documentsByVehicleId } = useDocumentsByVehicleIds(queue.map(v => v.id))

  async function handleValidate(vehicle: VehicleEntity) {
    try {
      const result = await reviewVehicle.mutateAsync({
        id: vehicle.id,
        decision: 'validated'
      })

      showToast(
        result.changed ? 'success' : 'info',
        result.changed
          ? 'Viatura validada.'
          : 'Esta viatura já estava validada.'
      )
      setOpenId(undefined)
    } catch (error) {
      showToast(
        'error',
        `Não foi possível validar a viatura. ${
          error instanceof Error ? error.message : 'Tente de novo.'
        }`
      )
    }
  }

  async function handleReject(vehicle: VehicleEntity, reason: string) {
    try {
      const result = await reviewVehicle.mutateAsync({
        id: vehicle.id,
        decision: 'rejected',
        reason
      })

      showToast(
        result.changed ? 'success' : 'info',
        result.changed
          ? 'Viatura recusada.'
          : 'Esta viatura já estava recusada.'
      )
      setOpenId(undefined)
    } catch (error) {
      showToast(
        'error',
        `Não foi possível recusar a viatura. ${
          error instanceof Error ? error.message : 'Tente de novo.'
        }`
      )
    }
  }

  const opened = queue.find(vehicle => vehicle.id === openId)

  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        title="Validação de viaturas"
        description="Reveja as fotos e os documentos de cada viatura e decida se o motorista pode receber corridas com ela."
        breadcrumbs={[{ label: 'Validação de viaturas' }]}
      />

      <FilterBar>
        <div className="w-full min-w-[12rem] max-w-[16rem]">
          <SelectSearchableCustom
            name="status"
            label="Estado"
            defaultValue="under_analysis"
            options={[
              { value: '', label: 'Todos' },
              { value: 'under_analysis', label: 'Em análise' },
              { value: 'validated', label: 'Validado' },
              { value: 'rejected', label: 'Rejeitado' }
            ]}
            onOptionChange={e =>
              setStatus((e || undefined) as VehicleStatusEnumType | undefined)
            }
          />
        </div>
      </FilterBar>

      {loading ? (
        <div
          role="status"
          className="flex w-full justify-center py-16 text-sm text-gray-500 dark:text-gray-400"
        >
          A carregar as viaturas…
        </div>
      ) : list.error && queue.length === 0 ? (
        <Panel>
          <EmptyState
            variant="error"
            title="Não foi possível ler as viaturas"
            description="Verifique a ligação e tente de novo."
            onRetry={() => void list.refetch()}
          />
        </Panel>
      ) : queue.length === 0 ? (
        <Panel>
          <EmptyState
            variant={status ? 'filtered' : 'empty'}
            title="Nenhuma viatura nesta fila"
            description={
              status
                ? 'Escolha outro estado para ver as restantes viaturas.'
                : 'As viaturas submetidas pelos motoristas aparecem aqui.'
            }
          />
        </Panel>
      ) : (
        <ReviewGrid>
          {queue.map(vehicle => {
            const driver = driversById.get(vehicle.user_id)
            const documentCount = (documentsByVehicleId.get(vehicle.id) ?? [])
              .length
            const plate = vehicle.plate || 'sem matrícula'

            return (
              <ReviewCard
                key={vehicle.id}
                label={`Abrir a viatura ${plate}`}
                thumbnail={vehicle.image || undefined}
                icon={<Car size={28} aria-hidden="true" />}
                title={plate}
                subtitle={
                  [
                    VEHICLE_TYPE_LABELS[vehicle.type],
                    [vehicle.brand, vehicle.model].filter(Boolean).join(' ')
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'sem descritivo'
                }
                meta={[
                  `${driver?.name ?? '— motorista não encontrado —'}${
                    driver?.phone ? ` · ${driver.phone}` : ''
                  }`,
                  `${documentCount} ${documentCount === 1 ? 'documento' : 'documentos'}`
                ]}
                status={<StatusBadge domain="vehicle" value={vehicle.status} />}
                date={`Submetida a ${formatReviewDate(vehicle.created_at)}`}
                onOpen={() => setOpenId(vehicle.id)}
              />
            )
          })}
        </ReviewGrid>
      )}

      {opened && (
        <VehicleReviewDrawer
          vehicle={opened}
          driver={driversById.get(opened.user_id)}
          documents={documentsByVehicleId.get(opened.id) ?? []}
          canDecide={can('manage_vehicles')}
          isPending={reviewVehicle.isPending}
          onClose={() => setOpenId(undefined)}
          onApprove={() => handleValidate(opened)}
          onReject={reason => handleReject(opened, reason)}
        />
      )}

      {!loading && (
        <ListFooter
          count={count}
          searching={false}
          loadError={!!list.error && queue.length > 0}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      )}
    </div>
  )
}
