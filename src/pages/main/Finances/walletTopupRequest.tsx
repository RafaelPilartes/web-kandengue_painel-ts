import { useState, useMemo } from 'react'

// Components
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { ReviewCard, ReviewGrid } from '@/components/review/ReviewCard'
import { EmptyState } from '@/components/ui/empty-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'
import { showToast } from '@/utils/toasts'
import { STATUS } from '@/constants/statusLabels'
import { formatKwanza } from '@/utils/number'

import { Wallet } from 'lucide-react'
import { formatDateTimeFromFirestore } from '@/utils/date'
import { getWalletTopupMethodTypeLabel } from '@/utils/gettersLabels'

// ViewModel
import {
  useWalletTopupRequestsActions,
  useWalletTopupRequestsList,
  useWalletTopupRequestsCount,
  useWalletTopupRequestsSearch,
  fetchWalletTopupRequestsPage
} from '@/viewModels/WalletTopupRequestViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toWalletTopupRequestExportRows } from '@/utils/exportRows'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { TopupReviewDrawer } from './components/TopupReviewDrawer'
import { useDriversByIds } from '@/hooks/useDriversByIds'

const statusFilterOptions = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: STATUS.walletTopup.pending.label },
  { value: 'approved', label: STATUS.walletTopup.approved.label },
  { value: 'rejected', label: STATUS.walletTopup.rejected.label }
]

export function WalletTopupRequestsPage() {
  // Filtros
  const search = useSearchTerm()
  // A fila é a dos pedidos por decidir. Ver os já decididos é um clique no
  // filtro; abrir o ecrã na lista toda escondia o trabalho que falta fazer.
  const [statusFilter, setStatusFilter] = useState<
    Partial<WalletTopupRequestInterface>
  >({
    status: 'pending'
  })
  // `user_id` holds the driver's document id, so only drivers are offered.
  const [driverId, setDriverId] = useState<string | null>(null)
  const filters = useMemo(
    () => ({ ...statusFilter, ...(driverId ? { user_id: driverId } : {}) }),
    [statusFilter, driverId]
  )

  // The request whose detail is open.
  const [rowSelect, setRowSelect] =
    useState<WalletTopupRequestInterface | null>(null)

  const { approveTopup, rejectTopup } = useWalletTopupRequestsActions()
  const list = useWalletTopupRequestsList({ filters, enabled: !search.active })
  const {
    data: count,
    isError: countError,
    refetch: refetchCount
  } = useWalletTopupRequestsCount(filters)
  const found = useWalletTopupRequestsSearch(
    search.active ? search.debounced : '',
    filters
  )

  const walletTopupRequests = search.active ? (found.data ?? []) : list.items
  const isLoadingRequests = search.active ? found.isLoading : list.isLoading
  const isErrorRequests = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryRequests = search.active ? found.refetch : list.refetch

  // Nome e telefone do motorista de cada linha. A lista só guarda o
  // `user_id`, e era por isso que a fila mostrava o id da carteira.
  const { driversById } = useDriversByIds(
    walletTopupRequests?.map(item => item.user_id) ?? []
  )

  const breadcrumbs = [{ label: 'Financeiro' }, { label: 'Carregamentos' }]

  /** "Ana Silva", or a neutral phrase while the driver is loading or gone. */
  function driverNameOf(item: WalletTopupRequestInterface) {
    return driversById.get(item.user_id)?.name ?? 'este motorista'
  }

  // The API calls are unchanged; the confirmations live in the detail drawer
  // (`TopupReviewDrawer`). Both resolve `true` when the write went through.
  async function handleApprove(item: WalletTopupRequestInterface) {
    try {
      const result = await approveTopup.mutateAsync(item.id)

      if (result.credited) {
        showToast(
          'success',
          `Carregamento de ${formatKwanza(item.amount)} aprovado.`
        )
      } else {
        // A API é idempotente: repetir não credita outra vez.
        showToast('info', 'Este carregamento já tinha sido aprovado.')
      }
      return true
    } catch (error) {
      showToast(
        'error',
        `Não foi possível aprovar o carregamento. ${
          error instanceof Error
            ? error.message
            : 'Houve um erro durante a aprovação.'
        }`
      )
      return false
    }
  }

  async function handleReject(item: WalletTopupRequestInterface, reason: string) {
    try {
      // Pela API: o motivo, o admin e o momento ficam em
      // `walletAuditLogs` dentro da mesma transacção. O painel não
      // escreve `topupRequests`. `adminId` não vai no corpo — a API
      // tira-o do token verificado.
      const result = await rejectTopup.mutateAsync({ id: item.id, reason })

      if (result.changed) {
        showToast(
          'success',
          `Carregamento de ${formatKwanza(item.amount)} rejeitado.`
        )
      } else {
        // A API é idempotente: o primeiro motivo é o que fica.
        showToast('info', 'Este carregamento já tinha sido rejeitado.')
      }
      return true
    } catch (error) {
      showToast(
        'error',
        `Não foi possível rejeitar o carregamento. ${
          error instanceof Error
            ? error.message
            : 'Houve um erro durante a rejeição.'
        }`
      )
      return false
    }
  }

  const onlyPendingQueue =
    !search.active && !driverId && statusFilter.status === 'pending'

  return (
    <>
      <ListPage
        header={{
          title: 'Carregamentos',
          description:
            'Reveja os pedidos de carregamento das carteiras dos motoristas e aprove ou rejeite cada um.',
          breadcrumbs
        }}
        filters={
          <>
            <div className="w-full min-w-[12rem] max-w-[16rem]">
              <SelectSearchableCustom
                name="status"
                label="Estado"
                defaultValue="pending"
                options={statusFilterOptions}
                onOptionChange={e => {
                  // `''` é "Todos": tem de limpar o filtro, não filtrar por
                  // `status: ''`, que não devolve documento nenhum.
                  setStatusFilter(prev => ({
                    ...prev,
                    status: (e || undefined) as WalletTopupRequestInterface['status']
                  }))
                }}
              />
            </div>
            <div className="w-full min-w-[14rem] max-w-md">
              <EntitySearchSelect
                id="person-filter"
                label="Filtrar por motorista"
                entity="drivers"
                value={driverId}
                onChange={ids => setDriverId(ids[0] ?? null)}
              />
            </div>
          </>
        }
        search={
          <SearchField
            label="Pesquisar carregamentos"
            // Prefix of the Unitel payer phone number (`phone_number`).
            placeholder="Pesquisar pelo telefone do pagador"
            onChange={e => search.setTerm(e.target.value)}
          />
        }
        exportButton={
          <ExportListButton
            count={count}
            countError={countError}
            onRetryCount={() => void refetchCount()}
            fetchPage={(after, limit) =>
              fetchWalletTopupRequestsPage({ filters, limit, after })
            }
            toRows={toWalletTopupRequestExportRows}
            filename="walletTopupRequests"
            title="Carregamentos"
            searchRows={search.active ? walletTopupRequests : null}
          />
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={walletTopupRequests.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        {isLoadingRequests ? (
          <div
            aria-busy="true"
            aria-label="A carregar os carregamentos"
            className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="h-24 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-700"
              />
            ))}
          </div>
        ) : isErrorRequests ? (
          <EmptyState
            variant="error"
            compact
            title="Não foi possível ler a lista"
            description="Verifique a ligação e tente de novo."
            onRetry={() => void retryRequests()}
          />
        ) : walletTopupRequests.length === 0 ? (
          <EmptyState
            compact
            variant={onlyPendingQueue ? 'empty' : 'filtered'}
            title={
              onlyPendingQueue
                ? 'Não há carregamentos por decidir'
                : 'Nenhum carregamento corresponde à pesquisa'
            }
            description={
              onlyPendingQueue
                ? 'Os pedidos novos aparecem aqui. Escolha "Todos" no estado para ver os já decididos.'
                : 'Experimente outro termo ou retire os filtros.'
            }
          />
        ) : (
          <ReviewGrid>
            {walletTopupRequests.map(item => {
              const driver = driversById.get(item.user_id)
              const at = formatDateTimeFromFirestore(item.created_at)
              return (
                <ReviewCard
                  key={item.id}
                  thumbnail={item.proof_url || undefined}
                  icon={<Wallet size={24} aria-hidden />}
                  title={formatKwanza(item.amount)}
                  meta={[
                    driver ? `${driver.name} · ${driver.phone ?? '—'}` : '—',
                    item.method ? getWalletTopupMethodTypeLabel(item.method) : '—'
                  ]}
                  status={<StatusBadge domain="walletTopup" value={item.status} />}
                  date={`Pedido a ${at.date} às ${at.time}`}
                  label={`Abrir o carregamento de ${formatKwanza(item.amount)} de ${driverNameOf(item)}`}
                  onOpen={() => setRowSelect(item)}
                />
              )
            })}
          </ReviewGrid>
        )}
      </ListPage>

      {rowSelect && (
        <TopupReviewDrawer
          item={rowSelect}
          driver={driversById.get(rowSelect.user_id)}
          driverName={driverNameOf(rowSelect)}
          onClose={() => setRowSelect(null)}
          onApprove={handleApprove}
          onReject={handleReject}
          isPending={approveTopup.isPending || rejectTopup.isPending}
        />
      )}
    </>
  )
}
