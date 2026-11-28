import { useState, useMemo } from 'react'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'
import swal from 'sweetalert'

// Components
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { InputWithButton } from '@/components/input/InputWithButton'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'
import ExportToExcel from '@/components/ExportToExcel'
import { ListFooter } from '@/components/ListFooter'

// Interfaces
import TableRow from '../../../components/table/TableRowWalletTopupRequest'

// ViewModel (simulação, depois ligamos com API)
import {
  useWalletTopupRequestsActions,
  useWalletTopupRequestsList,
  useWalletTopupRequestsCount,
  useWalletTopupRequestsSearch
} from '@/viewModels/WalletTopupRequestViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toWalletTopupRequestExportRows } from '@/utils/exportRows'
import type { WalletTopupStatus } from '@/types/enum'
import type { WalletTopupRequestInterface } from '@/interfaces/IWalletTopupRequest'
import { ModalViewTopupRequest } from './components/ModalViewTopupRequest'
import { useDriversByIds } from '@/hooks/useDriversByIds'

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

  const { approveTopup, rejectTopup } = useWalletTopupRequestsActions()
  const list = useWalletTopupRequestsList({ filters, enabled: !search.active })
  const { data: count } = useWalletTopupRequestsCount(filters)
  const found = useWalletTopupRequestsSearch(
    search.active ? search.debounced : '',
    filters
  )

  const walletTopupRequests = search.active ? (found.data ?? []) : list.items
  const isLoadingWalletTopupRequests = search.active
    ? found.isLoading
    : list.isLoading
  const dataToExport = useMemo(
    () => toWalletTopupRequestExportRows(walletTopupRequests),
    [walletTopupRequests]
  )

  // Nome e telefone do motorista de cada linha. A lista só guarda o
  // `user_id`, e era por isso que a fila mostrava o id da carteira.
  const { driversById } = useDriversByIds(
    walletTopupRequests?.map(item => item.user_id) ?? []
  )

  // Consts
  const namePageUppercase = 'Carregamentos'
  const namePageLowercase = 'solicitações'

  const itemsBreadcrumbs = [
    { label: 'Início', to: '/' },
    { label: namePageUppercase, to: '/walletTopupRequest' },
    { label: 'Listagem' }
  ]

  // Excluir (se for preciso remover carteira ou transação)
  function handleAction(docId: string, status: WalletTopupStatus) {
    if (status === 'approved') {
      swal({
        title: 'Tem certeza?',
        text: 'Uma vez aprovado, não poderá reverter!',
        buttons: ['Cancelar', 'Confirmar'],
        icon: 'warning',
        dangerMode: true
      }).then(async willApprove => {
        if (willApprove) {
          try {
            const result = await approveTopup.mutateAsync(docId)

            if (result.credited) {
              swal('Aprovado com sucesso', { icon: 'success' })
            } else {
              // A API é idempotente: repetir não credita outra vez.
              swal('Este carregamento já tinha sido aprovado', { icon: 'info' })
            }
          } catch (error: any) {
            swal('Erro ao aprovar', {
              text: error.message ?? 'Houve algum erro durante a aprovação...',
              icon: 'error'
            })
          }
        } else {
          swal('Nenhuma operação foi realizada!', { icon: 'error' })
        }
      })
    }

    if (status === 'rejected') {
      swal({
        title: 'Tem certeza?',
        text: 'Uma vez rejeitar, não poderá reverter!',
        content: {
          element: 'textarea',
          attributes: {
            placeholder: 'Motivo da rejeição...',
            rows: 4,
            id: 'rejection-reason' // ID para o textarea
          }
        },
        buttons: ['Cancelar', 'Confirmar'],
        icon: 'warning',
        dangerMode: true
      }).then(async willReject => {
        if (willReject) {
          // Capturar o valor do textarea manualmente
          const textarea = document.getElementById(
            'rejection-reason'
          ) as HTMLTextAreaElement
          const rejectionReason = textarea?.value.trim()

          // Validar se o motivo foi preenchido
          if (!rejectionReason) {
            swal('Erro!', 'Por favor, informe o motivo da rejeição.', 'error')
            return
          }

          try {
            // Pela API: o motivo, o admin e o momento ficam em
            // `walletAuditLogs` dentro da mesma transacção. O painel não
            // escreve `topupRequests`. `adminId` não vai no corpo — a API
            // tira-o do token verificado.
            const result = await rejectTopup.mutateAsync({
              id: docId,
              reason: rejectionReason
            })

            if (result.changed) {
              swal('Rejeitado com sucesso', { icon: 'success' })
            } else {
              // A API é idempotente: o primeiro motivo é o que fica.
              swal('Este carregamento já tinha sido rejeitado', { icon: 'info' })
            }
          } catch (error) {
            swal('Erro ao rejeitar', {
              text:
                error instanceof Error
                  ? error.message
                  : 'Houve algum erro durante a rejeição...',
              icon: 'error'
            })
          }
        } else {
          swal('Nenhuma operação foi realizada!', { icon: 'error' })
        }
      })
    }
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
          handleApprove={handleAction}
          handleReject={handleAction}
        />
      )),
    [walletTopupRequests, driversById]
  )

  // openModalViewRow
  function openModalViewTopupRequestRow(item: WalletTopupRequestInterface) {
    setRowSelect(item)
    setModalViewTopupRequestIsOpen(true)
  }

  return (
    <div className="w-full h-full flex flex-col gap-6">
      {/* Header */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <div className="flex flex-row justify-between items-center">
          <h1 className="text-2xl font-bold text-dark dark:text-light">
            {namePageUppercase}
          </h1>
          <Breadcrumbs items={itemsBreadcrumbs} />
        </div>
      </div>

      {/* Filtros */}
      <div className="w-full grid gap-6 md:grid-cols-5">
        <SelectSearchableCustom
          name="status"
          label="Status"
          defaultValue="pending"
          options={[
            { value: '', label: 'Todos' },
            { value: 'pending', label: 'Pendente' },
            { value: 'approved', label: 'Aprovado' },
            { value: 'rejected', label: 'Rejeitado' }
          ]}
          onOptionChange={e => {
            // `''` é "Todos": tem de limpar o filtro, não filtrar por
            // `status: ''`, que não devolve documento nenhum.
            setStatusFilter(prev => ({
              ...prev,
              status: (e || undefined) as WalletTopupRequestInterface['status']
            }))
          }}
        />

        <div className="md:col-span-2">
          <EntitySearchSelect
            id="person-filter"
            label="Filtrar por pessoa"
            entity="drivers"
            value={driverId}
            onChange={ids => setDriverId(ids[0] ?? null)}
          />
        </div>
      </div>

      {/* Ações */}
      <div className="w-full flex flex-row justify-between items-end">
        <ExportToExcel
          data={dataToExport}
          filename="walletTopupRequests"
          sheetName="Carteiras"
          titlePage="Lista de Carteiras e Transações"
          imageSrc="/logo/logo.png"
          orientation="landscape"
          scale={0.8}
        />

        <div className="w-full max-w-sm">
          <InputWithButton
            onChange={e => search.setTerm(e.target.value)}
            // Prefix of the Unitel payer phone number (`phone_number`).
            placeholder="Pesquisar pelo telefone do pagador"
            icon={<IoSearchSharp size={20} />}
            onButtonClick={() => undefined} // the search runs as you type
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <h1 className="text-xl font-bold text-dark dark:text-light">
          Lista de {namePageLowercase}
        </h1>

        <div className="relative w-full overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-sm font-thin bg-gray-300/40 dark:bg-gray-500/40">
              <tr>
                <th className="px-3 py-3 min-w-[12rem]">Motorista</th>
                <th className="px-3 py-3">Valor</th>
                <th className="px-3 py-3">Comprovativo</th>
                <th className="px-3 py-3">Data</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Método</th>
                <th className="px-3 py-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingWalletTopupRequests ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : walletTopupRequests?.length ? (
                rowsTable
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    Nenhum registro encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <ListFooter
          count={count}
          searching={search.active}
          searchResults={walletTopupRequests.length}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      </div>

      {modalViewTopupRequestIsOpen && rowSelect && (
        <ModalViewTopupRequest
          modalViewRowIsOpen={modalViewTopupRequestIsOpen}
          setModalViewRowIsOpen={setModalViewTopupRequestIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </div>
  )
}
