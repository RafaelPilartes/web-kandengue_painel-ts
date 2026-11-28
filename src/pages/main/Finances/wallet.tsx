import { useState, useMemo } from 'react'
import { Plus } from 'lucide-react'

// Components
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { EntitySearchSelect } from '@/components/selects/EntitySearchSelect'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { STATUS } from '@/constants/statusLabels'

// Interfaces
import type { WalletEntity } from '@/core/entities/Wallet'
import TableRow from '../../../components/table/TableRowWallet'

// ViewModel
import {
  useWalletsActions,
  useWalletsList,
  useWalletsCount,
  useWalletIdSearch,
  fetchWalletsPage
} from '@/viewModels/WalletViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toWalletExportRows } from '@/utils/exportRows'
import { ModalViewTransactions } from './components/ModalViewTransactions'
import type { WalletInterface } from '@/interfaces/IWallet'
import { ModalCreateWallet } from './components/ModalCreate'
import { ModalViewWallet } from './components/ModalView'

const statusFilterOptions = [
  { value: '', label: 'Todas' },
  { value: 'active', label: STATUS.wallet.active.label },
  { value: 'blocked', label: STATUS.wallet.blocked.label }
]

const columns: DataTableColumn[] = [
  { key: 'holder', header: 'Motorista', width: 'min-w-[16rem]', mobile: 'title' },
  { key: 'contact', header: 'Contacto', width: 'min-w-[8rem]', mobile: 'meta' },
  { key: 'balance', header: 'Saldo', align: 'right', width: 'min-w-[8rem]', mobile: 'meta', mobileLabel: true },
  { key: 'status', header: 'Estado', width: 'min-w-[8rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]', mobile: 'actions' }
]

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

  const confirm = useConfirm()
  const { setWalletStatus } = useWalletsActions()
  const list = useWalletsList({ filters, enabled: !search.active })
  const {
    data: count,
    isError: countError,
    refetch: refetchCount
  } = useWalletsCount(filters)
  const found = useWalletIdSearch(search.active ? search.debounced : '')

  const wallets = search.active ? (found.data ?? []) : list.items
  const isLoadingWallets = search.active ? found.isLoading : list.isLoading
  const isErrorWallets = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryWallets = search.active ? found.refetch : list.refetch

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<WalletInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)

  const breadcrumbs = [{ label: 'Financeiro' }, { label: 'Carteiras' }]

  // Activar / desactivar
  async function handleToggleStatus(
    item: WalletInterface,
    nextStatus: 'active' | 'inactive'
  ) {
    const deactivate = nextStatus === 'inactive'
    const owner = item.user?.name ?? 'este motorista'

    const confirmed = await confirm({
      title: deactivate
        ? `Desactivar a carteira de ${owner}?`
        : `Reactivar a carteira de ${owner}?`,
      description: deactivate
        ? 'A carteira deixa de poder ser usada. O saldo e o histórico são preservados, e pode reactivá-la depois.'
        : 'A carteira volta a ficar activa e utilizável.',
      confirmLabel: deactivate ? 'Desactivar carteira' : 'Reactivar carteira',
      tone: deactivate ? 'danger' : 'primary'
    })
    if (!confirmed) return

    try {
      const result = await setWalletStatus.mutateAsync({
        walletId: item.id as string,
        status: nextStatus
      })

      if (!result.changed) {
        showToast('info', 'A carteira já estava nesse estado.')
        return
      }

      showToast(
        'success',
        deactivate
          ? `Carteira de ${owner} desactivada.`
          : `Carteira de ${owner} reactivada.`
      )
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Ocorreu um erro inesperado. Tente novamente.'
      showToast('error', `Não foi possível alterar o estado da carteira. ${message}`)
    }
  }

  function openModalViewTransactionsRow(item: WalletInterface) {
    setRowSelect(item)
    setModalViewTransactionsIsOpen(true)
  }

  function openModalViewWalletRow(item: WalletInterface) {
    setRowSelect(item)
    setModalViewWalletIsOpen(true)
  }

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

  const isFiltered =
    search.active || !!statusFilter?.status || personId !== null

  return (
    <>
      <ListPage
        header={{
          title: 'Carteiras',
          description:
            'Consulte o saldo e o extracto de cada motorista, e active ou desactive carteiras.',
          breadcrumbs
        }}
        filters={
          <>
            <div className="w-full min-w-[12rem] max-w-[16rem]">
              <SelectSearchableCustom
                name="status"
                label="Estado"
                options={statusFilterOptions}
                onOptionChange={e =>
                  setStatusFilter(prev => ({
                    ...prev,
                    status: e as WalletEntity['status']
                  }))
                }
              />
            </div>
            <div className="w-full min-w-[14rem] max-w-md">
              <EntitySearchSelect
                id="person-filter"
                label="Filtrar por pessoa"
                entity={['drivers', 'users']}
                value={personId}
                onChange={ids => setPersonId(ids[0] ?? null)}
              />
            </div>
          </>
        }
        search={
          <SearchField
            label="Pesquisar carteiras"
            // Exact wallet id only; the person filter is the select beside it.
            placeholder="Pesquisar pelo código da carteira"
            onChange={e => search.setTerm(e.target.value)}
          />
        }
        exportButton={
          <ExportListButton
            count={count}
            countError={countError}
            onRetryCount={() => void refetchCount()}
            fetchPage={(after, limit) => fetchWalletsPage({ filters, limit, after })}
            toRows={toWalletExportRows}
            filename="wallets"
            title="Carteiras"
            searchRows={search.active ? wallets : null}
          />
        }
        primaryAction={
          <Button
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setModalCreateRowIsOpen(true)}
          >
            Criar carteira
          </Button>
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={wallets.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de carteiras"
          state={{
            isLoading: isLoadingWallets,
            isError: isErrorWallets,
            onRetry: () => void retryWallets(),
            isEmpty: wallets.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhuma carteira corresponde à pesquisa',
                  description: 'Experimente outro termo ou retire os filtros.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há carteiras',
                  description: 'As carteiras criadas aparecem aqui.',
                  action: (
                    <Button
                      icon={<Plus size={16} aria-hidden="true" />}
                      onClick={() => setModalCreateRowIsOpen(true)}
                    >
                      Criar carteira
                    </Button>
                  )
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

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
    </>
  )
}
