import { useEffect, useState, useMemo } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

// Components
import TableRow from '@/components/table/TableRowRide'
import { ExportListButton } from '@/components/ExportListButton'
import { ListFooter } from '@/components/ListFooter'
import { ListPage } from '@/components/list/ListPage'
import { DataTable, type DataTableColumn } from '@/components/list/DataTable'
import { SearchField } from '@/components/ui/search-field'
import { SelectSearchableCustom } from '@/components/selects/SelectSearchableCustom'
import {
  EntitySearchSelect,
  type PickedEntity
} from '@/components/selects/EntitySearchSelect'
import { RideDetailsDrawer } from '@/pages/main/Passengers/components/RideDetailsDrawer'
import { useConfirm } from '@/hooks/useConfirm'
import { showToast } from '@/utils/toasts'
import { mapFirebaseError } from '@/helpers/mapFirebaseError'
import { ridePersonFilter } from '@/utils/personFilter'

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

const columns: DataTableColumn[] = [
  { key: 'passenger', header: 'Passageiro', width: 'min-w-[11rem]' },
  { key: 'driver', header: 'Motorista', width: 'min-w-[12rem]' },
  { key: 'status', header: 'Estado', width: 'min-w-[8rem]' },
  { key: 'pickup', header: 'Origem', width: 'min-w-[8rem]' },
  { key: 'dropoff', header: 'Destino', width: 'min-w-[8rem]' },
  { key: 'distance', header: 'Distância', width: 'min-w-[6rem]' },
  { key: 'fare', header: 'Valor', width: 'min-w-[7rem]' },
  { key: 'requestedAt', header: 'Pedida em', width: 'min-w-[6rem]' },
  { key: 'actions', header: 'Acções', srOnly: true, width: 'w-[4rem]' }
]

export function RidesPage() {
  const navigate = useNavigate()
  const confirm = useConfirm()
  const location = useLocation()
  // `/rides/view/:deliveryId` renders this same page with the ride's drawer open.
  const { deliveryId } = useParams<{ deliveryId?: string }>()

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
  const isErrorRides = search.active ? found.isError : !!list.error && list.items.length === 0
  const retryRides = search.active ? found.refetch : list.refetch

  // The ride named in the URL, when there is one.
  const detail = useRideIdSearch(deliveryId ?? '')
  const detailRide = deliveryId ? (detail.data?.[0] ?? null) : null

  // Back to where the admin came from (e.g. a driver's statement), else the list.
  const closeDetail = () => {
    // `key` is 'default' only on the first entry of the session: no history to go back to.
    if (location.key !== 'default') navigate(-1)
    else navigate(routsNameMain.rides.index, { replace: true })
  }

  const notFound = !!deliveryId && detail.isSuccess && detail.data.length === 0
  useEffect(() => {
    if (!notFound) return
    showToast('error', 'Corrida não encontrada.')
    navigate(routsNameMain.rides.index, { replace: true })
  }, [notFound, navigate])

  const detailFailed = !!deliveryId && detail.isError
  useEffect(() => {
    if (!detailFailed) return
    showToast('error', 'Não foi possível abrir a corrida. Tente de novo.')
    navigate(routsNameMain.rides.index, { replace: true })
  }, [detailFailed, navigate])

  const breadcrumbs = [{ label: 'Corridas' }, { label: 'Todas' }]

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

  // Abrir página de detalhe
  const openPageViewRow = (id: string) => {
    navigate(`${routsNameMain.rides.viewStr}${id}`)
  }

  // Exclusão com confirmação
  async function handleDeleteRow(item: RideInterface) {
    const confirmed = await confirm({
      title: `Eliminar a corrida de ${item.user?.name || 'passageiro sem nome'} para ${item.dropoff?.name || 'destino sem nome'}?`,
      description:
        'A corrida deixa de existir no sistema. Esta acção não se pode desfazer.',
      confirmLabel: 'Eliminar corrida',
      tone: 'danger'
    })
    if (!confirmed) return

    try {
      await deleteRide.mutateAsync(item.id as string)
      showToast('success', 'Corrida eliminada.')
    } catch (error) {
      showToast(
        'error',
        `Não foi possível eliminar a corrida. ${String(mapFirebaseError(error))}`
      )
    }
  }

  // Tabela
  const rowsTable = useMemo(
    () =>
      rides?.map(item => (
        <TableRow
          key={item.id}
          rowItem={item}
          handleDeleteRow={handleDeleteRow}
          openPageViewRow={openPageViewRow}
        />
      )),
    [rides]
  )

  const isFiltered = search.active || !!statusFilter?.status || !!person

  return (
    <>
      <ListPage
        header={{
          title: 'Corridas',
          description:
            'Consulte as corridas pedidas, filtre por estado ou pessoa e abra o detalhe de cada uma.',
          breadcrumbs
        }}
        filters={
          <>
            <div className="w-full min-w-[12rem] max-w-[16rem]">
              <SelectSearchableCustom
                name="status"
                label="Estado"
                options={rideStatusOptions}
                onOptionChange={e => handleRideStatusChange(e as string)}
              />
            </div>
            {/* Passenger (user.id) or driver (driver.id) */}
            <div className="w-full min-w-[14rem] max-w-[20rem]">
              <EntitySearchSelect
                id="person-filter"
                label="Filtrar por pessoa"
                entity={['users', 'drivers']}
                value={person?.id ?? null}
                onChange={(_ids, picked) => setPerson(picked[0] ?? null)}
              />
            </div>
          </>
        }
        search={
          <SearchField
            label="Pesquisar corridas"
            // Exact ride id only; the person filter is the select beside it.
            placeholder="Pesquisar pelo código da corrida"
            onChange={e => search.setTerm(e.target.value)}
          />
        }
        exportButton={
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
        }
        footer={
          <ListFooter
            count={count}
            searching={search.active}
            searchResults={rides.length}
            hasMore={!!list.hasNextPage}
            loadingMore={list.isFetchingNextPage}
            loadError={!search.active && !!list.error && list.items.length > 0}
            onLoadMore={() => list.fetchNextPage()}
          />
        }
      >
        <DataTable
          columns={columns}
          caption="Lista de corridas"
          state={{
            isLoading: isLoadingRides,
            isError: isErrorRides,
            onRetry: () => void retryRides(),
            isEmpty: rides.length === 0
          }}
          empty={
            isFiltered
              ? {
                  title: 'Nenhuma corrida corresponde à pesquisa',
                  description: 'Experimente outro código ou retire os filtros.',
                  filtered: true
                }
              : {
                  title: 'Ainda não há corridas',
                  description: 'As corridas pedidas pelos passageiros aparecem aqui.'
                }
          }
        >
          {rowsTable}
        </DataTable>
      </ListPage>

      <RideDetailsDrawer
        ride={detailRide}
        isOpen={!!detailRide}
        onClose={closeDetail}
      />
    </>
  )
}
