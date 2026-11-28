import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import swal from 'sweetalert'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'

// Components
import TableRow from '@/components/table/TableRowDriver'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { InputWithButton } from '@/components/input/InputWithButton'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
// import { ModalCreateDriver } from './components/modal/ModalCreate'
// import { ModalEditDriver } from './components/modal/ModalEdit'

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

  // Estados para modais
  const [rowSelect, setRowSelect] = useState<DriverInterface | null>(null)
  const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  // Consts
  const namePageUppercase = 'Motoristas'
  const namePageLowercase = 'motoristas'
  const namePageSingular = 'motorista'

  const itemsBreadcrumbs = [
    { label: 'Início', to: routsNameMain.home },
    { label: namePageUppercase, to: routsNameMain.users.drivers.index },
    { label: 'Listagem' }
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


  // Abrir modal de Criação
  function openModalCreateRow() {
    setModalCreateRowIsOpen(true)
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
  function handleDeleteRow(item: DriverInterface) {
    swal({
      title: 'Tem certeza?',
      text: 'Uma vez excluído, não poderá recuperar!',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: true
    }).then(async willDelete => {
      if (willDelete) {
        try {
          await softDeleteDriver.mutateAsync({
            id: item.id as string,
            firebaseUid: item.firebase_uid
          })

          swal('Excluído com sucesso', {
            title: 'Usuario com sucesso',
            icon: 'success'
          })
        } catch (error) {
          const message = mapFirebaseError(error)

          swal('Erro ao excluir', {
            text: `Houve algum erro durante a exclusão, ${String(message)}`,
            icon: 'error'
          })
        }
      } else {
        swal('O usuario está seguro!', { icon: 'error' })
      }
    })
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

  return (
    <div className="w-full h-full flex flex-col gap-6">
      {/* Header */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <div className="w-full flex flex-row justify-between items-center max-w-s-960:flex-col max-w-s-960:items-start gap-2">
          <h1 className="text-2xl font-bold text-dark dark:text-light">
            {namePageUppercase}
          </h1>
          <Breadcrumbs items={itemsBreadcrumbs} />
        </div>
      </div>

      {/* Ações */}
      <div className="w-full grid gap-6 md:grid-cols-5">
        {/* Filtro por role */}
        <SelectSearchableCustom
          name="is_online"
          label="Atividade"
          options={isOnlineOptions}
          onOptionChange={e => handleDriverIsOnlineChange(e as string)}
        />
      </div>
      <div className="w-full flex flex-row justify-between items-end max-w-s-960:flex-col max-w-s-960:items-start gap-2">
        <div className="flex flex-row gap-4 items-center max-w-s-640:flex-col max-w-s-640:items-start">
          <button
            onClick={openModalCreateRow}
            className="py-2 px-4 rounded-lg bg-primary-200 text-white hover:bg-primary-500 active:bg-primary-700 flex items-center gap-4 transition-all"
          >
            Cadastrar {namePageSingular}
          </button>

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
        </div>

        <div className="w-full max-w-sm">
          <InputWithButton
            onChange={e => search.setTerm(e.target.value)}
            // Prefix search: matches the start of the name, phone, email or the exact ID.
            placeholder="Pesquisar por nome, telefone, email ou ID"
            icon={<IoSearchSharp size={20} />}
            onButtonClick={() => undefined} // the search runs as you type
          />
        </div>
      </div>

      {/* Tabela */}
      <div className="w-full p-6 rounded-md bg-light dark:bg-dark flex flex-col gap-6">
        <h1 className="text-xl font-bold text-dark dark:text-light">
          Listagem de {namePageLowercase}
        </h1>

        <div className="relative w-full overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500 dark:text-gray-400">
            <thead className="text-sm font-thin bg-gray-300/40 dark:bg-gray-500/40">
              <tr className="border-b dark:border-gray-700">
                <th className="px-3 py-3 w-[0rem]">Id</th>
                <th className="px-3 py-3 min-w-[18rem]">Usuário</th>
                <th className="px-3 py-3 min-w-[8rem]">Telefone</th>
                <th className="px-3 py-3 min-w-[8rem]">Atividade</th>
                <th className="px-3 py-3 min-w-[8rem]">Status</th>
                <th className="px-3 py-3 min-w-[12rem]">Data de Cadastro</th>
                <th className="px-3 py-3 min-w-[8rem]">Ação</th>
              </tr>
            </thead>

            <tbody>
              {isLoadingDrivers ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : drivers?.length ? (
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

          <ListFooter
            count={count}
            searching={search.active}
            searchResults={drivers.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      </div>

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
    </div>
  )
}
