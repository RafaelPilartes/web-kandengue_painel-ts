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
import type { WalletEntity } from '@/core/entities/Wallet'
import TableRow from '../../../components/table/TableRowWallet'

// ViewModel (simulação, depois ligamos com API)
import {
  useWalletsActions,
  useWalletsList,
  useWalletsCount,
  useWalletIdSearch
} from '@/viewModels/WalletViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toWalletExportRows } from '@/utils/exportRows'
import { ModalViewTransactions } from './components/ModalViewTransactions'
import type { WalletInterface } from '@/interfaces/IWallet'
import { ModalCreateWallet } from './components/ModalCreate'
import { ModalViewWallet } from './components/ModalView'

export function WalletsPage() {
  // Filtros
  const search = useSearchTerm()
  const [statusFilter, setStatusFilter] = useState<Partial<WalletEntity>>()
  const [personId, setPersonId] = useState<string | null>(null)
  // The owner is stored in `user.id` (dotted key, hence the cast).
  const filters = useMemo(
    () =>
      ({
        ...statusFilter,
        ...(personId ? { 'user.id': personId } : {})
      }) as Partial<WalletEntity>,
    [statusFilter, personId]
  )

  const [modalViewTransactionsIsOpen, setModalViewTransactionsIsOpen] =
    useState<boolean>(false)
  const [modalViewWalletIsOpen, setModalViewWalletIsOpen] =
    useState<boolean>(false)

  const { setWalletStatus } = useWalletsActions()
  const list = useWalletsList({ filters, enabled: !search.active })
  const { data: count } = useWalletsCount(filters)
  const found = useWalletIdSearch(search.active ? search.debounced : '')

  const wallets = search.active ? (found.data ?? []) : list.items
  const isLoadingWallets = search.active ? found.isLoading : list.isLoading
  const dataToExport = useMemo(() => toWalletExportRows(wallets), [wallets])

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<WalletInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  // const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  // Consts
  const namePageUppercase = 'Carteira & Transações'
  const namePageSingular = 'carteira'

  const itemsBreadcrumbs = [
    { label: 'Início', to: '/' },
    { label: namePageUppercase, to: '/wallet' },
    { label: 'Listagem' }
  ]

  // Rows da tabela
  const rowsTable = useMemo(
    () =>
      wallets?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          openPageViewTransactionsRow={openModalViewTransactionsRow}
          openPageViewWalletRow={openModalViewWalletRow}
          handleToggleStatus={handleToggleStatus}
        />
      )),
    [wallets]
  )

  // Activar / desactivar
  function handleToggleStatus(id: string, nextStatus: 'active' | 'inactive') {
    const desactivar = nextStatus === 'inactive'

    swal({
      title: 'Tem certeza?',
      text: desactivar
        ? 'A carteira deixa de poder ser usada. O saldo e o histórico são preservados, e pode reactivá-la depois.'
        : 'A carteira volta a ficar activa e utilizável.',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: desactivar
    }).then(async willChange => {
      if (!willChange) return

      try {
        const result = await setWalletStatus.mutateAsync({
          walletId: id,
          status: nextStatus
        })

        if (!result.changed) {
          swal('Sem alterações', {
            text: 'A carteira já estava nesse estado.',
            icon: 'info'
          })
          return
        }

        swal('Feito', {
          title: desactivar ? 'Carteira desactivada' : 'Carteira reactivada',
          icon: 'success'
        })
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Ocorreu um erro inesperado. Tente novamente.'

        swal('Erro', {
          text: `Não foi possível alterar o estado: ${message}`,
          icon: 'error'
        })
      }
    })
  }

  // openModalEditRow
  function openModalViewTransactionsRow(item: WalletInterface) {
    setRowSelect(item)
    setModalViewTransactionsIsOpen(true)
  }

  // openModalViewRow
  function openModalViewWalletRow(item: WalletInterface) {
    setRowSelect(item)
    setModalViewWalletIsOpen(true)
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
          options={[
            { value: '', label: 'Todos' },
            { value: 'active', label: 'Ativo' },
            { value: 'blocked', label: 'Bloqueado' }
          ]}
          onOptionChange={e =>
            setStatusFilter(prev => ({
              ...prev,
              status: e as WalletEntity['status']
            }))
          }
        />

        <div className="md:col-span-2">
          <EntitySearchSelect
            id="person-filter"
            label="Filtrar por pessoa"
            entity={['drivers', 'users']}
            value={personId}
            onChange={ids => setPersonId(ids[0] ?? null)}
          />
        </div>
      </div>

      {/* Ações */}
      <div className="w-full flex flex-row justify-between items-end max-w-s-960:flex-col max-w-s-960:items-start gap-2">
        <div className="flex flex-row gap-4 items-center max-w-s-640:flex-col max-w-s-640:items-start">
          <button
            onClick={() => setModalCreateRowIsOpen(true)}
            className="py-2 px-4 rounded-lg bg-primary-200 text-white hover:bg-primary-500 active:bg-primary-700 flex items-center gap-4 transition-all"
          >
            Adicionar {namePageSingular}
          </button>

          <ExportToExcel
            data={dataToExport}
            filename="wallets"
            sheetName="Carteiras"
            titlePage="Lista de Carteiras e Transações"
            imageSrc="/logo/logo.png"
            orientation="landscape"
            scale={0.8}
          />
        </div>

        <div className="w-full max-w-sm">
          <InputWithButton
            onChange={e => search.setTerm(e.target.value)}
            // Exact wallet id only; the person filter is the select above.
            placeholder="Pesquisar pelo ID da carteira"
            icon={<IoSearchSharp size={20} />}
            onButtonClick={() => undefined} // the search runs as you type
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <h1 className="text-xl font-bold text-dark dark:text-light">
          Lista de Motoristas & Saldos
        </h1>

        <div className="relative w-full overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-sm font-thin bg-gray-300/40 dark:bg-gray-500/40">
              <tr>
                <th className="px-3 py-3">ID</th>
                <th className="px-3 py-3">Motorista</th>
                <th className="px-3 py-3">Telefone</th>
                <th className="px-3 py-3">Saldo Atual</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingWallets ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : wallets?.length ? (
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
          searchResults={wallets.length}
          hasMore={!!list.hasNextPage}
          loadingMore={list.isFetchingNextPage}
          onLoadMore={() => list.fetchNextPage()}
        />
      </div>

      {modalCreateRowIsOpen && (
        <ModalCreateWallet
          modalCreateRowIsOpen={modalCreateRowIsOpen}
          setModalCreateRowIsOpen={setModalCreateRowIsOpen}
        />
      )}

      {modalViewTransactionsIsOpen && rowSelect && (
        <ModalViewTransactions
          modalViewRowIsOpen={modalViewTransactionsIsOpen}
          setModalViewRowIsOpen={setModalViewTransactionsIsOpen}
          baseInfo={rowSelect}
        />
      )}

      {modalViewWalletIsOpen && rowSelect && (
        <ModalViewWallet
          modalViewRowIsOpen={modalViewWalletIsOpen}
          setModalViewRowIsOpen={setModalViewWalletIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </div>
  )
}
