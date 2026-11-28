import { useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import swal from 'sweetalert'
import { IoSearchSharp } from 'react-icons/io5'
import { Spinner } from 'phosphor-react'

// Components
import TableRow from '@/components/table/TableRowRide'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { InputWithButton } from '@/components/input/InputWithButton'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import {
  EntitySearchSelect,
  type PickedEntity
} from '@/components/selects/EntitySearchSelect'
import { ridePersonFilter } from '@/utils/personFilter'
// import { ModalCreateRide } from './components/modal/ModalCreate'
// import { ModalEditRide } from './components/modal/ModalEdit'

// Data
import { routsNameMain } from '@/constants/routsName'
import { rideStatusOptions } from '@/data/selectOption'

// Interfaces
import type { RideInterface } from '@/interfaces/IRide'

// ViewModel
import {
  useRidesActions,
  useRidesList,
  useRidesCount,
  useRideIdSearch,
  fetchRidesPage
} from '@/viewModels/RideViewModel'
import { useSearchTerm } from '@/hooks/useSearchTerm'
import { toRideExportRows } from '@/utils/exportRows'
import type { RideEntity } from '@/core/entities/Ride'

export function RidesPage() {
  const navigate = useNavigate()

  // Filtros
  const search = useSearchTerm()

  const [statusFilter, setStatusFilter] = useState<Partial<RideEntity>>()
  const [person, setPerson] = useState<PickedEntity | null>(null)
  // The list and the count follow the same filters: status plus person.
  const filters = useMemo(
    () => ({ ...statusFilter, ...ridePersonFilter<RideEntity>(person) }),
    [statusFilter, person]
  )

  const { deleteRide } = useRidesActions()
  const list = useRidesList({ filters, enabled: !search.active })
  const { data: count, isError: countError, refetch: refetchCount } =
    useRidesCount(filters)
  const found = useRideIdSearch(search.active ? search.debounced : '')

  const rides = search.active ? (found.data ?? []) : list.items
  const isLoadingRides = search.active ? found.isLoading : list.isLoading

  // Estados para modais
  // const [rowSelect, setRowSelect] = useState<RideInterface | null>(null)
  // const [modalCreateRowIsOpen, setModalCreateRowIsOpen] = useState(false)
  // const [modalEditRowIsOpen, setModalEditRowIsOpen] = useState(false)

  // Consts
  const namePageUppercase = 'Corridas'
  const namePageLowercase = 'corridas'
  // const namePageSingular = 'corrida'

  const itemsBreadcrumbs = [
    { label: 'Início', to: routsNameMain.home },
    { label: namePageUppercase, to: routsNameMain.rides.index },
    { label: 'Listagem' }
  ]

  // Navegação
  const handleNavigation = (page: string) => {
    navigate(page)
  }

  // Handle Select
  const handleRideStatusChange = (valueSelected: string) => {
    if (valueSelected === '') {
      setStatusFilter(prev => ({ ...prev, status: undefined })) // limpa filtro
    } else {
      setStatusFilter(prev => ({
        ...prev,
        status: valueSelected as RideEntity['status']
      }))
    }
  }

  // // Abrir modal de edição
  function openModalEditRow(item: RideInterface) {
    // setRowSelect(item)
    // setModalEditRowIsOpen(true)
    console.log(item);
    
  }

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    handleNavigation(`${routsNameMain.rides.viewStr}${id}`)
  }

  // Exclusão com confirmação
  function handleDeleteRow(id: string) {
    swal({
      title: 'Tem certeza?',
      text: 'Uma vez excluído, você não poderá recuperar!',
      buttons: ['Cancelar', 'Confirmar'],
      icon: 'warning',
      dangerMode: true
    }).then(async willDelete => {
      if (willDelete) {
        deleteRide.mutate(id)
      } else {
        swal('O registro está seguro!', { icon: 'error' })
      }
    })
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      rides?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          openModalEditRow={openModalEditRow}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [rides]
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
        {/* Filtro por status */}
        <SelectSearchableCustom
          name="status"
          label="Status"
          options={rideStatusOptions}
          onOptionChange={e => handleRideStatusChange(e as string)}
        />

        {/* Filtro por pessoa: passageiro (user.id) ou motorista (driver.id) */}
        <div className="md:col-span-2">
          <EntitySearchSelect
            id="person-filter"
            label="Filtrar por pessoa"
            entity={['users', 'drivers']}
            value={person?.id ?? null}
            onChange={(_ids, picked) => setPerson(picked[0] ?? null)}
          />
        </div>
      </div>
      <div className="w-full flex flex-row justify-between items-end max-w-s-960:flex-col max-w-s-960:items-start gap-2">
        <div className="flex flex-row gap-4 items-center max-w-s-640:flex-col max-w-s-640:items-start">
          <ExportListButton
            count={count}
            countError={countError}
            onRetryCount={() => void refetchCount()}
            fetchPage={(after, limit) => fetchRidesPage({ filters, limit, after })}
            toRows={toRideExportRows}
            filename="rides"
            title="Corridas"
            searchRows={search.active ? rides : null}
          />
        </div>

        <div className="w-full max-w-sm">
          <InputWithButton
            onChange={e => search.setTerm(e.target.value)}
            // Exact ride id only; the person filter is the select above.
            placeholder="Pesquisar pelo ID da corrida"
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
                <th className="px-3 py-3 min-w-[12rem]">Solicitante</th>
                <th className="px-3 py-3 min-w-[12rem]">Motorista</th>
                <th className="px-3 py-3 min-w-[8rem]">Status</th>
                <th className="px-3 py-3 min-w-[10rem]">Origem</th>
                <th className="px-3 py-3 min-w-[10rem]">Destino</th>
                <th className="px-3 py-3 min-w-[8rem]">Distância</th>
                <th className="px-3 py-3 min-w-[8rem]">Preço Total</th>
                <th className="px-3 py-3 min-w-[12rem]">Data de solicitação</th>
                <th className="px-3 py-3 min-w-[8rem]">Ação</th>
              </tr>
            </thead>

            <tbody>
              {isLoadingRides ? (
                <tr>
                  <td colSpan={7} className="text-center py-6">
                    <Spinner
                      size={28}
                      className="text-primary-200 animate-spin"
                    />
                  </td>
                </tr>
              ) : rides?.length ? (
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
            searchResults={rides.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            onLoadMore={() => list.fetchNextPage()}
          />
        </div>
      </div>

      {/* {modalCreateRowIsOpen && <ModalCreateRide ... />} */}
      {/* {modalEditRowIsOpen && <ModalEditRide ... />} */}
    </div>
  )
}
