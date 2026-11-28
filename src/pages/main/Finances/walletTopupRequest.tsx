import { useState, useMemo } from 'react'

// Components
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { STATUS } from '@/constants/statusLabels'
import { formatKwanza } from '@/utils/number'

// Interfaces
import TableRow from '../../../components/table/TableRowWalletTopupRequest'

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
import { ModalViewTopupRequest } from './components/ModalViewTopupRequest'
import { useDriversByIds } from '@/hooks/useDriversByIds'

const statusFilterOptions = [
  { value: '', label: 'Todos' },
  { value: 'pending', label: STATUS.walletTopup.pending.label },
  { value: 'approved', label: STATUS.walletTopup.approved.label },
  { value: 'rejected', label: STATUS.walletTopup.rejected.label }
]

const columns: DataTableColumn[] = [
  { key: 'driver', header: 'Motorista', width: 'min-w-[12rem]' },
  { key: 'amount', header: 'Valor', align: 'right', width: 'min-w-[7rem]' },
  { key: 'proof', header: 'Comprovativo', width: 'min-w-[7rem]' },
  { key: 'date', header: 'Data', width: 'min-w-[7rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[7rem]' },
  { key: 'method', header: 'Método', width: 'min-w-[8rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]' }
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

  // Estados para modais
  const [rowSelect, setRowSelect] =
    useState<WalletTopupRequestInterface | null>(null)
  const [modalViewTopupRequestIsOpen, setModalViewTopupRequestIsOpen] =
    useState<boolean>(false)

  const confirm = useConfirm()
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

  // The API calls below are unchanged; only the confirmation and the feedback
  // are presented differently.
  async function handleApprove(item: WalletTopupRequestInterface) {
    const confirmed = await confirm({
      title: `Aprovar o carregamento de ${formatKwanza(item.amount)} de ${driverNameOf(item)}?`,
      description:
        'O valor é creditado na carteira do motorista. Depois de aprovado, não se pode reverter.',
      confirmLabel: 'Aprovar carregamento'
    })
    if (confirmed !== true) return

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
    } catch (error) {
      showToast(
        'error',
        `Não foi possível aprovar o carregamento. ${
          error instanceof Error
            ? error.message
            : 'Houve um erro durante a aprovação.'
        }`
      )
    }
  }

  async function handleReject(item: WalletTopupRequestInterface) {
    const confirmed = await confirm({
      title: `Rejeitar o carregamento de ${formatKwanza(item.amount)} de ${driverNameOf(item)}?`,
      description:
        'O pedido fica rejeitado e o valor não é creditado. Depois de rejeitado, não se pode reverter.',
      confirmLabel: 'Rejeitar carregamento',
      tone: 'danger',
      reason: {
        label: 'Motivo da rejeição',
        hint: 'Fica registado junto do pedido.',
        placeholder: 'Indique porque o carregamento é rejeitado'
      }
    })
    if (typeof confirmed !== 'object') return

    try {
      // Pela API: o motivo, o admin e o momento ficam em
      // `walletAuditLogs` dentro da mesma transacção. O painel não
      // escreve `topupRequests`. `adminId` não vai no corpo — a API
      // tira-o do token verificado.
      const result = await rejectTopup.mutateAsync({
        id: item.id,
        reason: confirmed.reason
      })

      if (result.changed) {
        showToast(
          'success',
          `Carregamento de ${formatKwanza(item.amount)} rejeitado.`
        )
      } else {
        // A API é idempotente: o primeiro motivo é o que fica.
        showToast('info', 'Este carregamento já tinha sido rejeitado.')
      }
    } catch (error) {
      showToast(
        'error',
        `Não foi possível rejeitar o carregamento. ${
          error instanceof Error
            ? error.message
            : 'Houve um erro durante a rejeição.'
        }`
      )
    }
  }

  function openModalViewTopupRequestRow(item: WalletTopupRequestInterface) {
    setRowSelect(item)
    setModalViewTopupRequestIsOpen(true)
  }

  // Rows da tabela
  const rowsTable = useMemo(
    () =>
      walletTopupRequests?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          driver={driversById.get(item.user_id)}
          openPageViewRow={openModalViewTopupRequestRow}
          handleApprove={handleApprove}
          handleReject={handleReject}
        />
      )),
    [walletTopupRequests, driversById]
  )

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
        <DataTable
          columns={columns}
          caption="Lista de carregamentos"
          state={{
            isLoading: isLoadingRequests,
            isError: isErrorRequests,
            onRetry: () => void retryRequests(),
            isEmpty: walletTopupRequests.length === 0
          }}
          empty={
            onlyPendingQueue
              ? {
                  title: 'Não há carregamentos por decidir',
                  description:
                    'Os pedidos novos aparecem aqui. Escolha "Todos" no estado para ver os já decididos.'
                }
              : search.active || driverId || statusFilter.status
                ? {
                    title: 'Nenhum carregamento corresponde à pesquisa',
                    description: 'Experimente outro termo ou retire os filtros.',
                    filtered: true
                  }
                : {
                    title: 'Ainda não há carregamentos',
                    description: 'Os pedidos de carregamento aparecem aqui.'
                  }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

      {modalViewTopupRequestIsOpen && rowSelect && (
        <ModalViewTopupRequest
          modalViewRowIsOpen={modalViewTopupRequestIsOpen}
          setModalViewRowIsOpen={setModalViewTopupRequestIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </>
  )
}
