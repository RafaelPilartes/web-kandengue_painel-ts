import { useState } from 'react'
import { FileText } from 'lucide-react'

// Components
import { PageHeader } from '@/components/ui/page-header'
import { Panel } from '@/components/ui/panel'
import { FilterBar } from '@/components/ui/filter-bar'
import { EmptyState } from '@/components/ui/empty-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { ReviewCard, ReviewGrid } from '@/components/review/ReviewCard'
import { DocumentReviewDrawer } from '@/components/review/DocumentReviewDrawer'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'
import { ListFooter } from '@/components/ListFooter'
import { showToast } from '@/utils/toasts'

// Data
import {
  useDocumentsActions,
  useDocumentsCount,
  useDocumentsList
} from '@/viewModels/DocumentViewModel'
import { useDriversByIds } from '@/hooks/useDriversByIds'
import { useAccess } from '@/hooks/useAccess'
import { documentStatusOptions, documentTypeOptions } from '@/data/selectOption'
import { getDocumentTypeLabel } from '@/utils/gettersLabels'
import { idCardSiblings } from '@/helpers/documentValidity'
import { mapApiError } from '@/helpers/apiError'
import { formatReviewDate } from '@/pages/main/Vehicles/VehicleReviewDrawer'
import type { DocumentEntity } from '@/core/entities/Document'
import type { DocumentInterface } from '@/interfaces/IDocument'

const isPdf = (url?: string) => !!url && /\.pdf(\?|#|$)/i.test(url)

/**
 * The queue of documents to validate, across every driver.
 *
 * Until now a pending document was found by opening drivers one by one. The
 * decision itself is the driver detail's: the same drawer, the same API routes
 * (`documents.feedback` is what the driver reads in the app).
 */
export function DocumentsPage() {
  // The queue is what is waiting for a decision; the other states are a click away.
  const [status, setStatus] = useState<DocumentEntity['status'] | undefined>('pending')
  const [type, setType] = useState<DocumentEntity['type'] | undefined>()
  const [driverId, setDriverId] = useState<string>()

  const [openId, setOpenId] = useState<string>()
  const [deciding, setDeciding] = useState(false)
  const { can } = useAccess()
  const { approveDocument, rejectDocument } = useDocumentsActions()

  const filters = { status, type, driverId }
  const list = useDocumentsList(filters)
  const { data: count } = useDocumentsCount(filters)
  const queue = list.items
  const loading = list.isLoading

  const { driversById } = useDriversByIds(queue.map(doc => doc.user?.id))

  async function decide(
    document: DocumentEntity,
    decision: 'approved' | 'rejected',
    { reason = '', expiresAt = null }: { reason?: string; expiresAt?: Date | null } = {}
  ) {
    try {
      setDeciding(true)
      const result =
        decision === 'approved'
          ? await approveDocument.mutateAsync({
              id: document.id,
              ...(expiresAt ? { expiresAt } : {})
            })
          : await rejectDocument.mutateAsync({
              id: document.id,
              reason: reason.trim()
            })
      setOpenId(undefined)
      showToast(
        result.changed ? 'success' : 'info',
        result.changed
          ? `Documento ${getDocumentTypeLabel(document.type)}, foi ${
              decision === 'approved' ? 'aprovado' : 'rejeitado'
            }`
          : 'Já estava assim — nada mudou.'
      )
    } catch (err) {
      showToast('error', mapApiError(err, 'Não foi possível decidir o documento.'))
    } finally {
      setDeciding(false)
    }
  }

  const opened = queue.find(doc => doc.id === openId)
  const hasFilter = !!type || !!driverId || status !== 'pending'

  return (
    <div className="flex h-full w-full flex-col gap-6">
      <PageHeader
        title="Documentos por validar"
        description="Reveja os documentos submetidos pelos motoristas e decida se ficam aprovados."
        breadcrumbs={[{ label: 'Documentos por validar' }]}
      />

      <FilterBar>
        <div className="w-full min-w-[12rem] max-w-[16rem]">
          <SelectSearchableCustom
            name="status"
            label="Estado"
            defaultValue="pending"
            options={documentStatusOptions}
            onOptionChange={value =>
              setStatus((value || undefined) as DocumentEntity['status'] | undefined)
            }
          />
        </div>
        <div className="w-full min-w-[12rem] max-w-[16rem]">
          <SelectSearchableCustom
            name="type"
            label="Tipo de documento"
            options={[{ value: '', label: 'Todos' }, ...documentTypeOptions]}
            onOptionChange={value =>
              setType((value || undefined) as DocumentEntity['type'] | undefined)
            }
          />
        </div>
        <div className="w-full min-w-[14rem] max-w-[20rem]">
          <EntitySearchSelect
            id="driver-filter"
            label="Filtrar por motorista"
            entity="drivers"
            value={driverId ?? null}
            onChange={(_ids, picked) => setDriverId(picked[0]?.id)}
          />
        </div>
      </FilterBar>

      {loading ? (
        <div
          role="status"
          className="flex w-full justify-center py-16 text-sm text-gray-500 dark:text-gray-400"
        >
          A carregar os documentos…
        </div>
      ) : list.error && queue.length === 0 ? (
        <Panel>
          <EmptyState
            variant="error"
            title="Não foi possível ler os documentos"
            description="Verifique a ligação e tente de novo."
            onRetry={() => void list.refetch()}
          />
        </Panel>
      ) : queue.length === 0 ? (
        <Panel>
          <EmptyState
            variant={hasFilter ? 'filtered' : 'empty'}
            title="Nenhum documento nesta fila"
            description={
              hasFilter
                ? 'Mude os filtros para ver os restantes documentos.'
                : 'Os documentos submetidos pelos motoristas aparecem aqui.'
            }
          />
        </Panel>
      ) : (
        <ReviewGrid>
          {queue.map(document => {
            const driver = driversById.get(document.user?.id ?? '')
            const typeLabel = getDocumentTypeLabel(document.type)
            return (
              <ReviewCard
                key={document.id}
                label={`Abrir ${typeLabel} de ${driver?.name ?? 'motorista'}`}
                thumbnail={isPdf(document.url) ? undefined : document.url}
                icon={<FileText size={28} aria-hidden="true" />}
                title={typeLabel}
                meta={[
                  `${driver?.name ?? '— motorista não encontrado —'}${
                    driver?.phone ? ` · ${driver.phone}` : ''
                  }`,
                  ...(document.vehicle_id ? ['Documento da viatura'] : [])
                ]}
                status={<StatusBadge domain="document" value={document.status} />}
                date={`Submetido a ${formatReviewDate(document.created_at)}`}
                onOpen={() => setOpenId(document.id)}
              />
            )
          })}
        </ReviewGrid>
      )}

      {opened && (
        <DocumentReviewDrawer
          key={opened.id}
          document={opened as unknown as DocumentInterface}
          siblings={idCardSiblings(opened, queue)}
          ownerName={driversById.get(opened.user?.id ?? '')?.name ?? 'motorista'}
          canDecide={can('manage_drivers')}
          isPending={deciding}
          onClose={() => setOpenId(undefined)}
          onApprove={expiresAt => decide(opened, 'approved', { expiresAt })}
          onReject={reason => decide(opened, 'rejected', { reason })}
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
