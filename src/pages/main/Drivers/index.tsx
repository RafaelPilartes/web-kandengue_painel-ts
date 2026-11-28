import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'

// Components
import TableRow from '@/components/table/TableRowDriver'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { Button } from '@/components/ui/button'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'

// Data
import { routsNameMain } from '@/constants/routsName'
import { isOnlineOptions } from '@/data/selectOption'

// Interfaces
import type { DriverInterface } from '@/interfaces/IDriver'

// ViewModel
import {
  useDriversActions,
  useDriversList,
  useDriverCount,
  useDriverSearch,
  fetchDriversPage
} from '@/viewModels/DriverViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toDriverExportRows } from '@/utils/exportRows'
import type { DriverEntity } from '@/core/entities/Driver'
import { ModalCreateDriver } from './components/ModalCreateDriver'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'
import { ModalEditDriver } from './components/ModalEditDriver'

export function DriverPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()
  // filters?: Partial<DriverEntity>
  const [filters, setFilters] = useState<Partial<DriverEntity>>()

  const { softDeleteDriver } = useDriversActions()
  const list = useDriversList({ filters, searchTerm: search.debounced })
  const { data: count, isError: countError, refetch: refetchCount } =
    useDriverCount(filters)
  const found = useDriverSearch(search.active ? search.debounced : '', filters)

  const drivers = search.active ? (found.data ?? []) : list.items
  const isLoadingDrivers = search.active ? found.isLoading : list.isLoading
  const isErrorDrivers = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryDrivers = search.active ? found.refetch : list.refetch
  const confirm = useConfirm()

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<DriverInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  // Abrir modal de Criação
  function openModalCreateRow() {
    setModalCreateRowIsOpen(true)
  }

  const breadcrumbs = [
    { label: 'Utilizadores' },
    { label: 'Motoristas' }
  ]

  const columns: DataTableColumn[] = [
    { key: 'driver', header: 'Motorista', width: 'min-w-[16rem]', mobile: 'title' },
    { key: 'contact', header: 'Contacto', width: 'min-w-[8rem]', mobile: 'meta' },
    { key: 'availability', header: 'Disponibilidade', width: 'min-w-[8rem]' },
    { key: 'status', header: 'Estado da conta', width: 'min-w-[8rem]' },
    { key: 'registeredAt', header: 'Registado em', width: 'min-w-[8rem]' },
    { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]', mobile: 'actions' }
  ]

  // Navegação
  const handleNavigation = (page: string) => {
    navigate(page)
  }

  // Handle Select
  const handleDriverIsOnlineChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setFilters(prev => ({ ...prev, is_online: undefined })) // limpa filtro
    } else {
      setFilters(prev => ({
        ...prev,
        is_online: valueSelected === 'true'
      }))
    }
  }

  // Abrir modal de edição
  function openModalEditRow(item: DriverInterface) {
    setRowSelect(item)
    setModalEditRowIsOpen(true)
  }

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    handleNavigation(`${routsNameMain.users.drivers.viewStr}${id}`)
  }

  // Exclusão com confirmação
  async function handleDeleteRow(item: DriverInterface) {
    const confirmed = await confirm({
      title: `Eliminar o motorista ${item.name}?`,
      description:
        'O motorista deixa de aparecer na lista e já não consegue entrar na aplicação. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar motorista',
      tone: 'danger'
    })
    if (!confirmed) return

    try {
      await softDeleteDriver.mutateAsync({
        id: item.id as string,
        firebaseUid: item.firebase_uid
      })
      showToast('success', `Motorista ${item.name} eliminado.`)
    } catch (error) {
      const message = mapFirebaseError(error)
      showToast(
        'error',
        `Não foi possível eliminar o motorista. ${String(message)}`
      )
    }
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      drivers?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          openModalEditRow={openModalEditRow}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [drivers]
  )

  const isFiltered = search.active || filters?.is_online !== undefined

  return (
    <>
      <ListPage
        header={{
          title: 'Motoristas',
          description:
            'Consulte, crie e edite as contas dos motoristas, e veja quem está disponível.',
          breadcrumbs
        }}
        filters={
          <div className="w-full min-w-[12rem] max-w-[16rem]">
            <SelectSearchableCustom
              name="is_online"
              label="Disponibilidade"
              options={isOnlineOptions}
              onOptionChange={e => handleDriverIsOnlineChange(e as string)}
            />
          </div>
        }
        search={
          <SearchField
            label="Pesquisar motoristas"
            // Prefix search: matches the start of the name, phone, email or the exact ID.
            placeholder="Pesquisar por nome, telefone, email ou ID"
            onChange={e => search.setTerm(e.target.value)}
          />
        }
        exportButton={
          <ExportListButton
            count={count}
            countError={countError}
            onRetryCount={() => void refetchCount()}
            fetchPage={(after, limit) => fetchDriversPage({ filters, limit, after })}
            toRows={toDriverExportRows}
            filename="drivers"
            title="Motoristas"
            searchRows={search.active ? drivers : null}
          />
        }
        primaryAction={
          <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
            Criar motorista
          </Button>
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={drivers.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de motoristas"
          state={{
            isLoading: isLoadingDrivers,
            isError: isErrorDrivers,
            onRetry: () => void retryDrivers(),
            isEmpty: drivers.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhum motorista corresponde à pesquisa',
                  description: 'Experimente outro termo ou retire os filtros.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há motoristas',
                  description: 'Os motoristas criados aparecem aqui.',
                  action: (
                    <Button icon={<Plus size={16} aria-hidden="true" />} onClick={openModalCreateRow}>
                      Criar motorista
                    </Button>
                  )
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

      {modalCreateRowIsOpen && (
        <ModalCreateDriver
          modalCreateRowIsOpen={modalCreateRowIsOpen}
          setModalCreateRowIsOpen={setModalCreateRowIsOpen}
        />
      )}
      {modalEditRowIsOpen && rowSelect && (
        <ModalEditDriver
          modalEditRowIsOpen={modalEditRowIsOpen}
          setModalEditRowIsOpen={setModalEditRowIsOpen}
          baseInfo={rowSelect}
        />
      )}
    </>
  )
}
