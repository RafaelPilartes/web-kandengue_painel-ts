import { useState } from 'react'
import { Spinner } from 'phosphor-react'
import { Check, ExternalLink, X as XIcon } from 'lucide-react'

// Components
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FilterBar } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { useConfirm } from '@/hooks/useConfirm'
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
import {
  getDocumentStatusLabel,
  getDocumentTypeLabel
} from '@/utils/gettersLabels'
import { VEHICLE_TYPE_LABELS } from '@rafaelpilartes/kandengue-shared/constants'
import { formatDateTimeFromFirestore } from '@/utils/date'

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

  const confirm = useConfirm()
  const { reviewVehicle } = useVehiclesActions()
  const list = useVehiclesList(status)
  const { data: count } = useVehiclesCount(status)
  const queue = list.items
  const loading = list.isLoading

  const { driversById } = useDriversByIds(queue.map(v => v.user_id))
  const { documentsByVehicleId } = useDocumentsByVehicleIds(queue.map(v => v.id))

  async function handleValidate(vehicle: VehicleEntity) {
    const willValidate = await confirm({
      title: `Validar a viatura ${vehicle.plate}?`,
      description:
        'A partir daí o motorista passa a poder receber corridas com ela.',
      confirmLabel: 'Validar viatura'
    })

    if (!willValidate) return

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
    } catch (error) {
      showToast(
        'error',
        `Não foi possível validar a viatura. ${
          error instanceof Error ? error.message : 'Tente de novo.'
        }`
      )
    }
  }

  async function handleReject(vehicle: VehicleEntity) {
    const decision = await confirm({
      title: `Recusar a viatura ${vehicle.plate}?`,
      description: 'O motivo fica visível ao motorista na app.',
      confirmLabel: 'Recusar viatura',
      tone: 'danger',
      reason: {
        label: 'Motivo da recusa',
        placeholder: 'O que o motorista tem de corrigir',
        hint: 'É isto que o motorista lê na app.'
      }
    })

    if (!decision || decision === true) return

    try {
      const result = await reviewVehicle.mutateAsync({
        id: vehicle.id,
        decision: 'rejected',
        reason: decision.reason
      })

      showToast(
        result.changed ? 'success' : 'info',
        result.changed
          ? 'Viatura recusada.'
          : 'Esta viatura já estava recusada.'
      )
    } catch (error) {
      showToast(
        'error',
        `Não foi possível recusar a viatura. ${
          error instanceof Error ? error.message : 'Tente de novo.'
        }`
      )
    }
  }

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
        <div className="flex w-full justify-center py-16">
          <Spinner size={28} className="animate-spin text-primary-200" />
        </div>
      ) : list.error ? (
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
        <div className="grid w-full gap-6 lg:grid-cols-2">
          {queue.map(vehicle => {
            const driver = driversById.get(vehicle.user_id)
            const documents = documentsByVehicleId.get(vehicle.id) ?? []
            const submittedAt = formatDateTimeFromFirestore(vehicle.created_at)
            const isUnderAnalysis = vehicle.status === 'under_analysis'
            const isRejected = vehicle.status === 'rejected'

            return (
              <Panel key={vehicle.id}>
                <div className="flex flex-row items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-lg font-bold text-dark dark:text-light">
                      {vehicle.plate || '— sem matrícula —'}
                    </span>
                    <span className="text-sm text-gray-600 dark:text-gray-300">
                      {VEHICLE_TYPE_LABELS[vehicle.type]} ·{' '}
                      {[vehicle.brand, vehicle.model, vehicle.color]
                        .filter(Boolean)
                        .join(' · ') || 'sem descritivo'}
                    </span>
                    <span className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {driver?.name ?? '— motorista não encontrado —'}
                      {driver?.phone ? ` · ${driver.phone}` : ''}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Submetida a {submittedAt.date} às {submittedAt.time}
                    </span>
                  </div>
                  <StatusBadge domain="vehicle" value={vehicle.status} />
                </div>

                {/* Fotos: a da viatura, e as dos documentos que lhe pertencem */}
                <div className="flex flex-row flex-wrap gap-3">
                  {vehicle.image && (
                    <a
                      href={vehicle.image}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Foto da viatura"
                      className="flex flex-col items-center gap-1"
                    >
                      <img
                        src={vehicle.image}
                        alt="Foto da viatura"
                        loading="lazy"
                        className="h-24 w-32 rounded object-cover border border-gray-200 dark:border-gray-700 hover:opacity-80"
                      />
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Viatura
                      </span>
                    </a>
                  )}

                  {documents.map(document => (
                    <a
                      key={document.id}
                      href={document.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${getDocumentTypeLabel(document.type)} — ${getDocumentStatusLabel(document.status)}`}
                      className="flex flex-col items-center gap-1"
                    >
                      <img
                        src={document.url}
                        alt={getDocumentTypeLabel(document.type)}
                        loading="lazy"
                        className="h-24 w-32 rounded object-cover border border-gray-200 dark:border-gray-700 hover:opacity-80"
                      />
                      <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                        {getDocumentTypeLabel(document.type)}
                        <ExternalLink size={12} />
                      </span>
                    </a>
                  ))}

                  {!vehicle.image && documents.length === 0 && (
                    <span className="text-xs text-gray-400">
                      Sem foto nem documentos submetidos
                    </span>
                  )}
                </div>

                {isRejected && vehicle.rejection_reason && (
                  <div className="p-3 rounded-md bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Motivo da recusa — é isto que o motorista vê na app
                    </p>
                    <p className="text-sm text-dark dark:text-light">
                      {vehicle.rejection_reason}
                    </p>
                  </div>
                )}

                {/* Uma viatura validada não se retira por aqui: isso tira o
                    motorista do dispatch e a API recusa-o. Uma recusada
                    pode ser corrigida. */}
                {vehicle.status !== 'validated' && (
                  <div className="flex flex-row gap-3 pt-2">
                    <Button
                      className="flex-1"
                      icon={<Check size={16} aria-hidden="true" />}
                      onClick={() => handleValidate(vehicle)}
                      disabled={reviewVehicle.isPending}
                    >
                      Validar viatura
                    </Button>
                    {isUnderAnalysis && (
                      <Button
                        variant="danger"
                        className="flex-1"
                        icon={<XIcon size={16} aria-hidden="true" />}
                        onClick={() => handleReject(vehicle)}
                        disabled={reviewVehicle.isPending}
                      >
                        Recusar viatura
                      </Button>
                    )}
                  </div>
                )}
              </Panel>
            )
          })}
        </div>
      )}

      {!loading && (
        <ListFooter
          count={count}
          searching={false}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      )}
    </div>
  )
}
